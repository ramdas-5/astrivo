import { notFound } from 'next/navigation';
import { getDb } from '@astrivo/database';
import { getHubAccess, listAuditLogs } from '@astrivo/core';
import { hasPermission } from '@astrivo/permissions';
import { requireSession } from '@/lib/session';
import { EmptyState } from '@/components/ui/empty-state';
import { Badge } from '@/components/ui/badge';
import { FileText } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function HubAdminAuditPage({
  params,
}: {
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const session = await requireSession(`/h/${hubId}/admin/audit`);
  const db = getDb();
  const access = await getHubAccess(db, hubId, session.user.id);
  if (!access) notFound();

  const canAudit = hasPermission('hub.audit.view', access.subject);
  if (!canAudit) notFound();

  const logs = await listAuditLogs(db, hubId, session.user.id, 100);

  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div>
        <h2 className="text-section font-semibold text-ink">Audit Logs</h2>
        <p className="text-meta text-muted">
          Immutable event log of administrative actions, moderation decisions, and membership changes.
        </p>
      </div>

      {logs.length === 0 ? (
        <EmptyState
          title="No audit entries"
          description="Administrative actions taken in this Hub will be permanently logged here."
          icon={<FileText className="size-6 text-accent" aria-hidden="true" />}
        />
      ) : (
        <div className="flex flex-col divide-y divide-line/20 border border-line/25 rounded-sm bg-canvas/40 overflow-hidden">
          {logs.map((log) => (
            <div key={log.id} className="flex flex-col gap-1 p-3.5 text-meta sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <Badge tone="neutral">{log.action}</Badge>
                <span className="font-medium text-ink">{log.actorName}</span>
                {log.targetType ? (
                  <span className="text-caption text-muted">
                    on {log.targetType} {log.targetId ? `(${log.targetId.slice(0, 8)}…)` : ''}
                  </span>
                ) : null}
              </div>

              <span className="text-caption text-muted">
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
