import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import {
  notifications,
  outboxEvents,
  type Database,
  type NotificationRow,
} from '@astrivo/database';
import type { NotificationDto, NotificationType, NotificationsDto } from '@astrivo/contracts';

export function notificationToDto(row: NotificationRow): NotificationDto {
  return {
    id: row.id,
    type: row.type,
    data: row.data ?? {},
    seenAt: row.seenAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Creates a notification and its outbox delivery row inside the caller's transaction. */
export async function createNotificationWithOutbox(
  db: Database,
  input: { userId: string; type: NotificationType; data: Record<string, unknown> },
): Promise<NotificationDto> {
  const [row] = await db
    .insert(notifications)
    .values({ userId: input.userId, type: input.type, data: input.data })
    .returning();
  if (!row) throw new Error('Failed to create notification');

  await db.insert(outboxEvents).values({
    aggregateType: 'notification',
    aggregateId: row.id,
    eventType: 'notification:created',
    payload: { notificationId: row.id, userId: row.userId },
  });

  return notificationToDto(row);
}

export async function listNotifications(
  db: Database,
  userId: string,
  limit = 50,
): Promise<NotificationsDto> {
  const bounded = Math.min(Math.max(limit, 1), 100);
  const [rows, count] = await Promise.all([
    db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(bounded),
    countUnseenNotifications(db, userId),
  ]);
  return { notifications: rows.map(notificationToDto), unseenCount: count };
}

export async function countUnseenNotifications(db: Database, userId: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), isNull(notifications.seenAt)));
  return Number(row?.count ?? 0);
}

export async function markNotificationsSeen(
  db: Database,
  userId: string,
  ids?: string[],
): Promise<number> {
  const conditions = [eq(notifications.userId, userId), isNull(notifications.seenAt)];
  if (ids && ids.length > 0) {
    conditions.push(inArray(notifications.id, [...new Set(ids)].slice(0, 100)));
  }
  await db
    .update(notifications)
    .set({ seenAt: new Date() })
    .where(and(...conditions));
  return countUnseenNotifications(db, userId);
}

export async function loadNotificationDto(
  db: Database,
  notificationId: string,
): Promise<NotificationDto | null> {
  const [row] = await db
    .select()
    .from(notifications)
    .where(eq(notifications.id, notificationId))
    .limit(1);
  return row ? notificationToDto(row) : null;
}
