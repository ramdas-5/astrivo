import { notFound } from 'next/navigation';
import { getDb } from '@astrivo/database';
import { listRoles } from '@astrivo/core';
import { hasPermission } from '@astrivo/permissions';
import { requireSession } from '@/lib/session';
import { getHubAccessCached } from '@/lib/server-data';
import { RolesEditor } from './roles-editor';

export const dynamic = 'force-dynamic';

export default async function HubAdminRolesPage({
  params,
}: {
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const session = await requireSession(`/h/${hubId}/admin/roles`);
  const db = getDb();
  const access = await getHubAccessCached(hubId, session.user.id);
  if (!access) notFound();

  const canManageRoles = hasPermission('hub.roles.manage', access.subject);
  if (!canManageRoles) notFound();

  const roles = await listRoles(db, hubId, session.user.id, access);

  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div>
        <h2 className="text-section font-semibold text-ink">Roles & Permissions</h2>
        <p className="text-meta text-muted">
          Define permission tiers for members in {access.hub.name}. Server-side rules prevent privilege escalation.
        </p>
      </div>

      <RolesEditor hubId={hubId} initialRoles={roles} />
    </div>
  );
}
