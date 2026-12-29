import { notFound } from 'next/navigation';
import { getDb } from '@astrivo/database';
import { listInvites } from '@astrivo/core';
import { hasPermission } from '@astrivo/permissions';
import { requireSession } from '@/lib/session';
import { getHubAccessCached } from '@/lib/server-data';
import { InvitesPanel } from './invites-panel';

export const dynamic = 'force-dynamic';

export default async function HubInvitesPage({
  params,
}: {
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const session = await requireSession(`/h/${hubId}/invites`);
  const db = getDb();

  const access = await getHubAccessCached(hubId, session.user.id);
  if (!access) notFound();

  const canInvite = hasPermission('hub.invite', access.subject);
  if (!canInvite) notFound();

  const invites = await listInvites(db, hubId, session.user.id, access);

  return (
    <div className="scroll-contained mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col p-4 md:p-8">
      <div className="mb-6 flex flex-col gap-1 border-b border-line/30 pb-4">
        <h1 className="text-page font-semibold tracking-tight text-ink">Hub Invitations</h1>
        <p className="text-meta text-muted">
          Create, share, and revoke invitation links for {access.hub.name}.
        </p>
      </div>

      <InvitesPanel hubId={hubId} initialInvites={invites} />
    </div>
  );
}
