import { and, desc, eq } from 'drizzle-orm';
import {
  auditLogs,
  hubMembers,
  messages,
  moderationActions,
  moderationReports,
  rooms,
  users,
  type Database,
} from '@astrivo/database';
import { conflict, notFound, validation } from '../errors';
import { getHubAccess, requireHubAccess } from '../access';
import { recordAudit } from './audit';

export interface CreateReportInput {
  hubId: string;
  targetType: 'message' | 'user';
  targetId: string;
  reason: string;
  details?: string;
}

export async function createReport(
  db: Database,
  reporterId: string,
  input: CreateReportInput,
): Promise<{ id: string }> {
  const access = await getHubAccess(db, input.hubId, reporterId);
  requireHubAccess(access, 'hub.view');

  let targetUserId: string | null = null;

  if (input.targetType === 'message') {
    const [row] = await db
      .select({ authorId: messages.authorId, roomId: messages.roomId, hubId: rooms.hubId })
      .from(messages)
      .innerJoin(rooms, eq(rooms.id, messages.roomId))
      .where(eq(messages.id, input.targetId))
      .limit(1);
    if (!row || row.hubId !== input.hubId) throw notFound('That message could not be found.');
    targetUserId = row.authorId;
  } else {
    const [membership] = await db
      .select({ userId: hubMembers.userId })
      .from(hubMembers)
      .where(
        and(
          eq(hubMembers.hubId, input.hubId),
          eq(hubMembers.userId, input.targetId),
          eq(hubMembers.membershipStatus, 'active'),
        ),
      )
      .limit(1);
    if (!membership) throw notFound('That member could not be found.');
    targetUserId = membership.userId;
  }

  const [report] = await db
    .insert(moderationReports)
    .values({
      reporterId,
      hubId: input.hubId,
      targetType: input.targetType,
      targetId: input.targetId,
      targetUserId,
      reason: input.reason,
      details: input.details?.trim() || null,
    })
    .returning({ id: moderationReports.id });
  if (!report) throw new Error('Failed to create report');

  await recordAudit(db, {
    actorId: reporterId,
    hubId: input.hubId,
    action: 'report.create',
    targetType: input.targetType,
    targetId: input.targetId,
    metadata: { reason: input.reason },
  });

  return { id: report.id };
}

export async function listReports(
  db: Database,
  hubId: string,
  userId: string,
  status: 'open' | 'resolved' | 'dismissed' | 'all' = 'open',
) {
  const access = await getHubAccess(db, hubId, userId);
  requireHubAccess(access, 'moderation.view');

  const where =
    status === 'all'
      ? eq(moderationReports.hubId, hubId)
      : and(eq(moderationReports.hubId, hubId), eq(moderationReports.status, status));

  const rows = await db
    .select({
      id: moderationReports.id,
      targetType: moderationReports.targetType,
      targetId: moderationReports.targetId,
      reason: moderationReports.reason,
      details: moderationReports.details,
      status: moderationReports.status,
      createdAt: moderationReports.createdAt,
      reporterName: users.displayName,
    })
    .from(moderationReports)
    .innerJoin(users, eq(users.id, moderationReports.reporterId))
    .where(where)
    .orderBy(desc(moderationReports.createdAt))
    .limit(100);

  return rows.map((row) => ({
    id: row.id,
    targetType: row.targetType,
    targetId: row.targetId,
    reason: row.reason,
    details: row.details,
    status: row.status,
    reporterName: row.reporterName,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function resolveReport(
  db: Database,
  hubId: string,
  reportId: string,
  userId: string,
  resolution: 'resolved' | 'dismissed',
): Promise<void> {
  const access = await getHubAccess(db, hubId, userId);
  requireHubAccess(access, 'moderation.action');

  const updated = await db
    .update(moderationReports)
    .set({ status: resolution, resolvedBy: userId, resolvedAt: new Date() })
    .where(
      and(
        eq(moderationReports.id, reportId),
        eq(moderationReports.hubId, hubId),
        eq(moderationReports.status, 'open'),
      ),
    )
    .returning({ id: moderationReports.id });
  if (updated.length === 0) throw conflict('That report is already resolved or unavailable.');

  await recordAudit(db, {
    actorId: userId,
    hubId,
    action: 'report.resolve',
    targetType: 'report',
    targetId: reportId,
    metadata: { resolution },
  });
}

export async function listAuditLogs(db: Database, hubId: string, userId: string, limit = 100) {
  const access = await getHubAccess(db, hubId, userId);
  requireHubAccess(access, 'hub.audit.view');

  const rows = await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      targetType: auditLogs.targetType,
      targetId: auditLogs.targetId,
      metadata: auditLogs.metadata,
      createdAt: auditLogs.createdAt,
      actorName: users.displayName,
    })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorId))
    .where(eq(auditLogs.hubId, hubId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(Math.min(limit, 200));

  return rows.map((row) => ({
    id: row.id,
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    metadata: row.metadata,
    actorName: row.actorName ?? 'System',
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function listModerationHistory(db: Database, hubId: string, userId: string) {
  const access = await getHubAccess(db, hubId, userId);
  requireHubAccess(access, 'moderation.view');

  const rows = await db
    .select({
      id: moderationActions.id,
      action: moderationActions.action,
      reason: moderationActions.reason,
      metadata: moderationActions.metadata,
      createdAt: moderationActions.createdAt,
      targetName: users.displayName,
    })
    .from(moderationActions)
    .leftJoin(users, eq(users.id, moderationActions.targetUserId))
    .where(eq(moderationActions.hubId, hubId))
    .orderBy(desc(moderationActions.createdAt))
    .limit(100);

  return rows.map((row) => ({
    id: row.id,
    action: row.action,
    reason: row.reason,
    metadata: row.metadata,
    targetName: row.targetName ?? 'Unknown member',
    createdAt: row.createdAt.toISOString(),
  }));
}

export function validateReportTarget(targetType: string, targetId: string): void {
  if (!['message', 'user'].includes(targetType)) {
    throw validation('Choose a valid report target.');
  }
  if (!targetId) throw validation('Choose something to report.');
}
