import Link from 'next/link';
import { UsersRound } from 'lucide-react';
import { featureFlags, listMembers, listRoles } from '@astrivo/core';
import { getDb } from '@astrivo/database';
import { loadHubShell } from '@/lib/server-data';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { MemberActions } from '@/components/hub/member-actions';
import { formatDate } from '@/lib/utils';

export const metadata = { title: 'Members' };
export const dynamic = 'force-dynamic';

export default async function MembersPage({ params }: { params: Promise<{ hubId: string }> }) {
  const { hubId } = await params;
  const shell = await loadHubShell(hubId);
  if (!shell.ok) return null;
  const db = getDb();
  const [members, roles] = await Promise.all([
    listMembers(db, hubId, shell.data.session.user.id),
    listRoles(db, hubId, shell.data.session.user.id),
  ]);

  return (
    <div className="scroll-contained flex-1">
      <header className="border-b border-line/25 bg-sidebar/40 px-4 py-5 sm:px-6">
        <h1 className="flex items-center gap-2 text-page font-semibold">
          <UsersRound className="size-5 text-accent" aria-hidden="true" /> Members
        </h1>
        <p className="mt-1 text-meta text-muted">
          {members.length} active {members.length === 1 ? 'member' : 'members'} in {shell.data.hub.name}.
        </p>
      </header>

      <div className="mx-auto w-full max-w-4xl px-4 py-5 sm:px-6">
        {members.length === 0 ? (
          <EmptyState title="No members" description="This Hub has no active members." />
        ) : (
          <ul className="divide-y divide-line/20 overflow-hidden rounded-md border border-line/35 bg-surface">
            {members.map((member) => (
              <li key={member.userId} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <Avatar name={member.displayName} color={member.color} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-meta font-medium">
                    <Link href={`/u/${member.username}`} className="hover:underline">
                      {member.displayName}
                    </Link>
                    <span className="text-caption text-muted">@{member.username}</span>
                    {member.isOwner ? <Badge tone="accent">Owner</Badge> : null}
                  </p>
                  <p className="text-caption text-muted">
                    {member.isOwner ? 'Owner' : member.roleName} · joined {formatDate(member.joinedAt)}
                  </p>
                </div>
                <MemberActions
                  hubId={hubId}
                  member={member}
                  roles={roles.map((role) => ({
                    id: role.id,
                    name: role.name,
                    priority: role.priority,
                    permissions: role.permissions,
                  }))}
                  canManageMembers={shell.data.permissions.manageMembers}
                  canManageRoles={shell.data.permissions.manageRoles}
                  isOwnerViewer={shell.data.isOwner}
                  dmEnabled={featureFlags().dm && member.userId !== shell.data.session.user.id}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
