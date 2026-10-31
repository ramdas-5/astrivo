import { auditLogs, type Database } from '@astrivo/database';

export interface AuditInput {
  actorId?: string | null;
  hubId?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Append-only operational record. Metadata is always redacted by callers:
 * never store message bodies, tokens or credentials here.
 */
export async function recordAudit(db: Database, input: AuditInput): Promise<void> {
  await db.insert(auditLogs).values({
    actorId: input.actorId ?? null,
    hubId: input.hubId ?? null,
    action: input.action,
    targetType: input.targetType ?? null,
    targetId: input.targetId ?? null,
    metadata: input.metadata ?? {},
  });
}
