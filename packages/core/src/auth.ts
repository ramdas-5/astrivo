import { and, desc, eq, gt, isNull, ne, or } from 'drizzle-orm';
import {
  type Database,
  authSessions,
  userPreferences,
  userProfiles,
  users,
  verificationTokens,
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
import { appUrl, authPepper, isProduction, sessionTtlDays } from './env';
import { queueEmail } from './mail';

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarColor: string;
  emailVerified: boolean;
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
      emailVerifiedAt: users.emailVerifiedAt,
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
      emailVerified: true,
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

export async function revokeSession(db: Database, userId: string, sessionId: string): Promise<void> {
  const result = await db
    .update(authSessions)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(authSessions.id, sessionId),
        eq(authSessions.userId, userId),
        isNull(authSessions.revokedAt),
      ),
    )
    .returning({ id: authSessions.id });
  if (result.length === 0) throw notFound('That session could not be found.');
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

export async function listSessions(db: Database, userId: string) {
  return db
    .select({
      id: authSessions.id,
      userAgent: authSessions.userAgent,
      createdAt: authSessions.createdAt,
      lastSeenAt: authSessions.lastSeenAt,
      expiresAt: authSessions.expiresAt,
    })
    .from(authSessions)
    .where(
      and(
        eq(authSessions.userId, userId),
        isNull(authSessions.revokedAt),
        gt(authSessions.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(authSessions.lastSeenAt));
}

async function issueVerificationToken(
  db: Database,
  userId: string,
  identifier: string,
  purpose: 'verify_email' | 'reset_password',
  ttlMs: number,
): Promise<string> {
  await db
    .update(verificationTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(verificationTokens.userId, userId),
        eq(verificationTokens.purpose, purpose),
        isNull(verificationTokens.usedAt),
      ),
    );
  const token = generateToken(24);
  await db.insert(verificationTokens).values({
    userId,
    purpose,
    tokenHash: hashToken(token),
    identifier,
    expiresAt: new Date(Date.now() + ttlMs),
  });
  return token;
}

export interface RegisterInput {
  email: string;
  username: string;
  displayName: string;
  password: string;
}

export interface RegisterResult {
  user: AuthUser;
  token: string;
  sessionId: string;
  expiresAt: Date;
  /** True when the verification link is only visible in the development outbox. */
  verificationPending: boolean;
  /** Development-only convenience link. Never returned in production. */
  devVerificationUrl?: string;
}

export async function registerUser(
  db: Database,
  input: RegisterInput,
  meta: SessionMeta = {},
): Promise<RegisterResult> {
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
        emailVerifiedAt: new Date(),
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
      emailVerified: true,
      status: 'active',
    },
    token: session.token,
    sessionId: session.sessionId,
    expiresAt: session.expiresAt,
    verificationPending: false,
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
): Promise<RegisterResult> {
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
      emailVerified: true,
      status: user.status,
    },
    token: session.token,
    sessionId: session.sessionId,
    expiresAt: session.expiresAt,
    verificationPending: false,
  };
}

export async function verifyEmailToken(_db: Database, _token: string): Promise<boolean> {
  return true;
}

export async function resendVerificationEmail(
  _db: Database,
  _userId: string,
): Promise<{ sent: boolean; alreadyVerified: boolean; devVerificationUrl?: string }> {
  return { sent: false, alreadyVerified: true };
}

export async function requestPasswordReset(
  db: Database,
  email: string,
): Promise<{ devResetUrl?: string }> {
  const [user] = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(and(eq(users.emailNormalized, normalizeEmail(email)), isNull(users.deletedAt)))
    .limit(1);

  // Generic response: never reveal whether an account exists.
  if (!user) return {};

  const token = await issueVerificationToken(db, user.id, user.email, 'reset_password', HOUR);
  const url = `${appUrl()}/reset-password?token=${token}`;
  const queued = await queueEmail(db, {
    to: user.email,
    subject: 'Reset your Astrivo password',
    text: `A password reset was requested for your Astrivo account.\n\nChoose a new password:\n${url}\n\nThis link expires in one hour. If you did not request this, you can ignore it.`,
  });
  return queued.devPreview && !isProduction() ? { devResetUrl: url } : {};
}

export async function resetPasswordWithToken(
  db: Database,
  token: string,
  newPassword: string,
): Promise<string> {
  const [row] = await db
    .select({ id: verificationTokens.id, userId: verificationTokens.userId })
    .from(verificationTokens)
    .where(
      and(
        eq(verificationTokens.tokenHash, hashToken(token)),
        eq(verificationTokens.purpose, 'reset_password'),
        isNull(verificationTokens.usedAt),
        gt(verificationTokens.expiresAt, new Date()),
      ),
    )
    .limit(1);

  if (!row) throw validation('That reset link is invalid or has expired. Request a new one.');

  const passwordHash = await hashPassword(newPassword);
  await db.transaction(async (tx) => {
    await tx
      .update(verificationTokens)
      .set({ usedAt: new Date() })
      .where(eq(verificationTokens.id, row.id));
    await tx
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, row.userId));
    await tx
      .update(authSessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(authSessions.userId, row.userId), isNull(authSessions.revokedAt)));
  });
  return row.userId;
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
      emailVerifiedAt: users.emailVerifiedAt,
      bio: userProfiles.bio,
      pronouns: userProfiles.pronouns,
      location: userProfiles.location,
      links: userProfiles.links,
      theme: userPreferences.theme,
      presenceVisibility: userPreferences.presenceVisibility,
      reducedMotion: userPreferences.reducedMotion,
      messageDensity: userPreferences.messageDensity,
      dmPrivacy: userPreferences.dmPrivacy,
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
    emailVerified: Boolean(row.emailVerifiedAt),
    bio: row.bio ?? null,
    pronouns: row.pronouns ?? null,
    location: row.location ?? null,
    links: row.links ?? [],
    preferences: {
      theme: row.theme ?? 'dark',
      presenceVisibility: row.presenceVisibility ?? 'online',
      reducedMotion: row.reducedMotion ?? false,
      messageDensity: row.messageDensity ?? 'comfortable',
      dmPrivacy: row.dmPrivacy ?? 'shared_hubs',
    },
  };
}

export async function deleteAccount(
  db: Database,
  userId: string,
  password: string,
): Promise<void> {
  const [user] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) throw notFound('Account not found.');
  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) throw validation('Enter your current password to confirm deletion.');

  const anonymized = `deleted-${userId.slice(0, 8)}`;
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        status: 'deleted',
        deletedAt: new Date(),
        email: `${anonymized}@deleted.invalid`,
        emailNormalized: `${anonymized}@deleted.invalid`,
        username: anonymized,
        usernameNormalized: anonymized,
        displayName: 'Former member',
        passwordHash: await hashPassword(generateToken(24)),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
    await tx
      .update(authSessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(authSessions.userId, userId), isNull(authSessions.revokedAt)));
  });
}
