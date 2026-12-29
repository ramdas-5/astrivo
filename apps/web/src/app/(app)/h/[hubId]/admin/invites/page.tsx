import { notFound } from 'next/navigation';
import { getDb } from '@astrivo/database';
import { listInvites } from '@astrivo/core';
import { hasPermission } from '@astrivo/permissions';
import { requireSession } from '@/lib/session';
import { getHubAccessCached } from '@/lib/server-data';
import { InvitesPanel } from '../../invites/invites-panel';

export const dynamic = 'force-dynamic';

export default async function HubAdminInvitesPage({
  params,
}: {
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const session = await requireSession(`/h/${hubId}/admin/invites`);
  const db = getDb();
  const access = await getHubAccessCached(hubId, session.user.id);
  if (!access) notFound();

  const canInvite = hasPermission('hub.invite', access.subject);
  if (!canInvite) notFound();

  const invites = await listInvites(db, hubId, session.user.id, access);

  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div>
        <h2 className="text-section font-semibold text-ink">Invitation Links Administration</h2>
        <p className="text-meta text-muted">
          Generate invite links, monitor active usage counts, and revoke compromised links.
        </p>
      </div>

      <InvitesPanel hubId={hubId} initialInvites={invites} />
    </div>
  );
}
