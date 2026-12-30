import { inArray } from 'drizzle-orm';
import { userPresence, type Database } from '@astrivo/database';

/**
 * Presence rows are written by the realtime gateway on connect, disconnect and
 * heartbeat. The online flag is only trusted when the heartbeat is recent, so a
 * crashed gateway cannot leave someone "online" forever.
 */
export const PRESENCE_STALE_MS = 90_000;

export interface PresenceState {
  online: boolean;
  lastSeenAt: string | null;
}

export async function markPresenceOnline(db: Database, userId: string): Promise<void> {
  const now = new Date();
  await db
    .insert(userPresence)
    .values({ userId, online: true, lastSeenAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: userPresence.userId,
      set: { online: true, lastSeenAt: now, updatedAt: now },
    });
}

export async function markPresenceOffline(db: Database, userId: string): Promise<void> {
  const now = new Date();
  await db
    .insert(userPresence)
    .values({ userId, online: false, lastSeenAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: userPresence.userId,
      set: { online: false, lastSeenAt: now, updatedAt: now },
    });
}

export async function touchPresence(db: Database, userId: string): Promise<void> {
  const now = new Date();
  await db
    .insert(userPresence)
    .values({ userId, online: true, lastSeenAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: userPresence.userId,
      set: { lastSeenAt: now, updatedAt: now },
    });
}

export async function getPresenceMap(
  db: Database,
  userIds: string[],
): Promise<Map<string, PresenceState>> {
  const unique = [...new Set(userIds)];
  const result = new Map<string, PresenceState>();
  for (const id of unique) result.set(id, { online: false, lastSeenAt: null });
  if (unique.length === 0) return result;

  const rows = await db
    .select({
      userId: userPresence.userId,
      online: userPresence.online,
      lastSeenAt: userPresence.lastSeenAt,
    })
    .from(userPresence)
    .where(inArray(userPresence.userId, unique));

  const cutoff = Date.now() - PRESENCE_STALE_MS;
  for (const row of rows) {
    const fresh = row.lastSeenAt.getTime() >= cutoff;
    result.set(row.userId, {
      online: Boolean(row.online) && fresh,
      lastSeenAt: row.lastSeenAt.toISOString(),
    });
  }
  return result;
}
