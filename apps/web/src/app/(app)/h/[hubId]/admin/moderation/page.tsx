import { notFound } from 'next/navigation';
import { getDb } from '@astrivo/database';
import { getHubAccess, listReports } from '@astrivo/core';
import { hasPermission } from '@astrivo/permissions';
import { requireSession } from '@/lib/session';
import { ModerationQueue } from './moderation-queue';

export const dynamic = 'force-dynamic';

export default async function HubAdminModerationPage({
  params,
}: {
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const session = await requireSession(`/h/${hubId}/admin/moderation`);
  const db = getDb();
  const access = await getHubAccess(db, hubId, session.user.id);
  if (!access) notFound();

  const canViewReports =
    hasPermission('moderation.view', access.subject) ||
    hasPermission('moderation.action', access.subject);
  if (!canViewReports) notFound();

  const reports = await listReports(db, hubId, session.user.id, 'all');

  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div>
        <h2 className="text-section font-semibold text-ink">Moderation Report Queue</h2>
        <p className="text-meta text-muted">
          Review community-submitted reports for policy infractions and apply resolutions.
        </p>
      </div>

      <ModerationQueue hubId={hubId} initialReports={reports} />
    </div>
  );
}
