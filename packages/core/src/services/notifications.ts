import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { notifications, type Database, type NotificationRow } from '@astrivo/database';
import type { NotificationDto } from '@astrivo/contracts';

export type NotificationType = NotificationDto['type'];

export async function createNotification(
  db: Database,
  userId: string,
  type: NotificationType,
  data: Record<string, unknown>,
): Promise<string> {
  const [row] = await db
    .insert(notifications)
    .values({ userId, type, data })
    .returning({ id: notifications.id });
  if (!row) throw new Error('Failed to create notification');
  return row.id;
}

function toDto(row: NotificationRow): NotificationDto {
  return {
    id: row.id,
    type: row.type,
    data: row.data ?? {},
    seenAt: row.seenAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listNotifications(
  db: Database,
  userId: string,
  limit = 40,
): Promise<NotificationDto[]> {
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(Math.min(limit, 100));
  return rows.map(toDto);
}

export async function countUnseenNotifications(db: Database, userId: string): Promise<number> {
  const rows = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), isNull(notifications.seenAt)));
  return rows.length;
}

export async function markNotificationsSeen(
  db: Database,
  userId: string,
  ids?: string[],
): Promise<void> {
  if (ids && ids.length > 0) {
    await db
      .update(notifications)
      .set({ seenAt: new Date() })
      .where(
        and(
          eq(notifications.userId, userId),
          isNull(notifications.seenAt),
          inArray(notifications.id, ids.slice(0, 100)),
        ),
      );
    return;
  }
  await db
    .update(notifications)
    .set({ seenAt: new Date() })
    .where(and(eq(notifications.userId, userId), isNull(notifications.seenAt)));
}
