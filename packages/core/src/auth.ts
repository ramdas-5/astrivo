import { and, eq, gt, isNull, ne, or } from 'drizzle-orm';
import {
  type Database,
  authSessions,
  userPreferences,
  userProfiles,
  users,
} from '@astrivo/database';
import { colorForId, type MeDto } from '@astrivo/contracts';
import {
  generateToken,
  hashIp,
  hashPassword,
  hashToken,
  verifyPassword,
} from '@astrivo/security';
import { conflict, forbidden, notFound, unauthorized, validation } from './errors';
import { authPepper, sessionTtlDays } from './env';

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarColor: string;
  status: 'active' | 'suspended' | 'deleted';
}

export interface AuthContext {
  sessionId: string;
  user: AuthUser;
  expiresAt: Date;
}

export interface SessionMeta {
  userAgent?: string | null;
  ip?: string | null;
}

const HOUR = 60 * 60 * 1000;
const fakeHashCache: { value: string | null } = { value: null };

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

async function fakeCompare(password: string): Promise<void> {
  if (!fakeHashCache.value) fakeHashCache.value = await hashPassword('astrivo-timing-placeholder');
  await verifyPassword(password, fakeHashCache.value);
}

export async function createSession(
  db: Database,
  userId: string,
  meta: SessionMeta = {},
): Promise<{ token: string; sessionId: string; expiresAt: Date }> {
  const token = generateToken(32);
  const expiresAt = new Date(Date.now() + sessionTtlDays() * 24 * HOUR);
  const [row] = await db
    .insert(authSessions)
    .values({
      userId,
      tokenHash: hashToken(token),
      expiresAt,
      userAgent: meta.userAgent?.slice(0, 300) ?? null,
      ipHash: meta.ip ? hashIp(meta.ip, authPepper()) : null,
    })
    .returning({ id: authSessions.id });
  if (!row) throw new Error('Failed to create session');
  return { token, sessionId: row.id, expiresAt };
}

export async function getSessionByToken(db: Database, token: string): Promise<AuthContext | null> {
  if (!token || token.length < 20) return null;
  const [row] = await db
    .select({
      sessionId: authSessions.id,
      expiresAt: authSessions.expiresAt,
      lastSeenAt: authSessions.lastSeenAt,
      id: users.id,
      email: users.email,
      username: users.username,
      displayName: users.displayName,
      avatarColor: users.avatarColor,
      status: users.status,
    })
    .from(authSessions)
    .innerJoin(users, eq(authSessions.userId, users.id))
    .where(
      and(
        eq(authSessions.tokenHash, hashToken(token)),
        isNull(authSessions.revokedAt),
        gt(authSessions.expiresAt, new Date()),
        isNull(users.deletedAt),
      ),
    )
    .limit(1);

  if (!row || row.status !== 'active') return null;

  if (Date.now() - row.lastSeenAt.getTime() > HOUR) {
    await db
      .update(authSessions)
      .set({ lastSeenAt: new Date() })
      .where(eq(authSessions.id, row.sessionId));
  }

  return {
    sessionId: row.sessionId,
    expiresAt: row.expiresAt,
    user: {
      id: row.id,
      email: row.email,
      username: row.username,
      displayName: row.displayName,
      avatarColor: row.avatarColor,
      status: row.status,
    },
  };
}

export async function revokeSessionByToken(db: Database, token: string): Promise<void> {
  await db
    .update(authSessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(authSessions.tokenHash, hashToken(token)), isNull(authSessions.revokedAt)));
}

export async function revokeAllSessions(
  db: Database,
  userId: string,
  exceptSessionId?: string,
): Promise<void> {
  const conditions = [eq(authSessions.userId, userId), isNull(authSessions.revokedAt)];
  if (exceptSessionId) conditions.push(ne(authSessions.id, exceptSessionId));
  await db
    .update(authSessions)
    .set({ revokedAt: new Date() })
    .where(and(...conditions));
}

export interface RegisterInput {
  email: string;
  username: string;
  displayName: string;
  password: string;
}

export interface AuthResult {
  user: AuthUser;
  token: string;
  sessionId: string;
  expiresAt: Date;
}

export async function registerUser(
  db: Database,
  input: RegisterInput,
  meta: SessionMeta = {},
): Promise<AuthResult> {
  const emailNormalized = normalizeEmail(input.email);
  const usernameNormalized = normalizeUsername(input.username);

  const existing = await db
    .select({ id: users.id, emailNormalized: users.emailNormalized })
    .from(users)
    .where(
      or(eq(users.emailNormalized, emailNormalized), eq(users.usernameNormalized, usernameNormalized)),
    )
    .limit(2);

  if (existing.some((row) => row.emailNormalized === emailNormalized)) {
    throw conflict('An account with that email already exists. Try signing in instead.');
  }
  if (existing.length > 0) {
    throw conflict('That username is already taken.');
  }

  const passwordHash = await hashPassword(input.password);

  const created = await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({
        email: input.email.trim(),
        emailNormalized,
        username: input.username.trim(),
        usernameNormalized,
        displayName: input.displayName.trim(),
        passwordHash,
        avatarColor: colorForId(usernameNormalized),
      })
      .returning({ id: users.id });
    if (!user) throw new Error('Failed to create account');

    await tx.insert(userProfiles).values({ userId: user.id }).onConflictDoNothing();
    await tx.insert(userPreferences).values({ userId: user.id }).onConflictDoNothing();

    return { userId: user.id };
  });

  const session = await createSession(db, created.userId, meta);

  return {
    user: {
      id: created.userId,
      email: input.email.trim(),
      username: input.username.trim(),
      displayName: input.displayName.trim(),
      avatarColor: colorForId(usernameNormalized),
      status: 'active',
    },
    token: session.token,
    sessionId: session.sessionId,
    expiresAt: session.expiresAt,
  };
}

/**
 * Signs in by email address or username. Both are stored normalized, so a
 * single equality check against each column resolves either form without
 * revealing which one matched.
 */
export async function loginUser(
  db: Database,
  identifier: string,
  password: string,
  meta: SessionMeta = {},
): Promise<AuthResult> {
  const normalized = identifier.trim().toLowerCase();
  const [user] = await db
    .select()
    .from(users)
    .where(or(eq(users.emailNormalized, normalized), eq(users.usernameNormalized, normalized)))
    .limit(1);

  if (!user || user.deletedAt) {
    await fakeCompare(password);
    throw unauthorized('Email, username or password is incorrect.');
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) throw unauthorized('Email, username or password is incorrect.');
  if (user.status !== 'active') {
    throw forbidden('This account is suspended. Contact support if you believe this is a mistake.');
  }

  const session = await createSession(db, user.id, meta);

  return {
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      displayName: user.displayName,
      avatarColor: user.avatarColor,
      status: user.status,
    },
    token: session.token,
    sessionId: session.sessionId,
    expiresAt: session.expiresAt,
  };
}

export async function changePassword(
  db: Database,
  userId: string,
  currentPassword: string,
  newPassword: string,
  keepSessionId?: string,
): Promise<void> {
  const [user] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) throw notFound('Account not found.');
  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) throw validation('Your current password is incorrect.');
  const passwordHash = await hashPassword(newPassword);
  await db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, userId));
  await revokeAllSessions(db, userId, keepSessionId);
}

export async function getMe(db: Database, userId: string): Promise<MeDto> {
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      username: users.username,
      displayName: users.displayName,
      avatarColor: users.avatarColor,
      bio: userProfiles.bio,
      pronouns: userProfiles.pronouns,
      location: userProfiles.location,
      links: userProfiles.links,
      theme: userPreferences.theme,
      reducedMotion: userPreferences.reducedMotion,
      messageDensity: userPreferences.messageDensity,
    })
    .from(users)
    .leftJoin(userProfiles, eq(userProfiles.userId, users.id))
    .leftJoin(userPreferences, eq(userPreferences.userId, users.id))
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1);

  if (!row) throw notFound('Account not found.');

  return {
    id: row.id,
    email: row.email,
    username: row.username,
    displayName: row.displayName,
    color: row.avatarColor,
    bio: row.bio ?? null,
    pronouns: row.pronouns ?? null,
    location: row.location ?? null,
    links: row.links ?? [],
    preferences: {
      theme: row.theme ?? 'dark',
      reducedMotion: row.reducedMotion ?? false,
      messageDensity: row.messageDensity ?? 'comfortable',
    },
  };
}
