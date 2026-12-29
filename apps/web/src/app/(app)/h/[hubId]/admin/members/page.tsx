import { notFound } from 'next/navigation';
import { getDb } from '@astrivo/database';
import { listMembers, listRoles } from '@astrivo/core';
import { hasPermission } from '@astrivo/permissions';
import { requireSession } from '@/lib/session';
import { getHubAccessCached } from '@/lib/server-data';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { MemberActions } from '@/components/hub/member-actions';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function HubAdminMembersPage({
  params,
}: {
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const session = await requireSession(`/h/${hubId}/admin/members`);
  const db = getDb();
  const access = await getHubAccessCached(hubId, session.user.id);
  if (!access) notFound();

  const canManageMembers = hasPermission('hub.members.manage', access.subject);
  const canManageRoles = hasPermission('hub.roles.manage', access.subject);

  const [members, roles] = await Promise.all([
    listMembers(db, hubId, session.user.id, access),
    listRoles(db, hubId, session.user.id, access),
  ]);

  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div>
        <h2 className="text-section font-semibold text-ink">Member Administration</h2>
        <p className="text-meta text-muted">
          Manage member roles, kick or ban accounts.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        {members.map((member) => (
          <div
            key={member.userId}
            className="flex items-center justify-between gap-4 rounded-sm border border-line/25 bg-canvas/60 p-4"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Avatar name={member.displayName} color={member.color} size="md" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-meta font-medium text-ink">
                    {member.displayName}
                  </span>
                  <span className="text-caption text-muted">@{member.username}</span>
                  {member.isOwner ? <Badge tone="accent">Owner</Badge> : null}
                </div>
                <p className="text-caption text-muted">
                  {member.isOwner ? 'Owner' : member.roleName} · Joined {formatDate(member.joinedAt)}
                </p>
              </div>
            </div>

            <MemberActions
              hubId={hubId}
              member={member}
              roles={roles.map((r) => ({
                id: r.id,
                name: r.name,
                priority: r.priority,
                permissions: r.permissions,
              }))}
              canManageMembers={canManageMembers}
              canManageRoles={canManageRoles}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
