import { notFound, redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { getDb } from '@astrivo/database';
import { getHubAccess } from '@astrivo/core';
import { hasPermission } from '@astrivo/permissions';
import { requireSession } from '@/lib/session';
import { AdminNav } from './admin-nav';

export const dynamic = 'force-dynamic';

export default async function HubAdminLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const session = await requireSession(`/h/${hubId}/admin`);
  const access = await getHubAccess(getDb(), hubId, session.user.id);
  if (!access) notFound();

  const permissions = {
    manageHub: hasPermission('hub.manage', access.subject),
    manageRooms: hasPermission('room.manage', access.subject) || hasPermission('room.create', access.subject),
    manageRoles: hasPermission('hub.roles.manage', access.subject),
    manageMembers: hasPermission('hub.members.manage', access.subject),
    moderation: hasPermission('moderation.action', access.subject) || hasPermission('moderation.view', access.subject),
    audit: hasPermission('hub.audit.view', access.subject),
    invites: hasPermission('hub.invite', access.subject),
  };

  const hasAnyAdminAccess = Object.values(permissions).some(Boolean);
  if (!hasAnyAdminAccess) {
    redirect(`/h/${hubId}`);
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col p-4 md:p-8">
      <div className="mb-6 flex flex-col gap-1 border-b border-line/30 pb-4">
        <h1 className="text-page font-bold tracking-tight text-ink">Hub Management</h1>
        <p className="text-meta text-muted">
          Administration, roles, rooms, and moderation for {access.hub.name}.
        </p>
      </div>

      <div className="flex flex-col gap-8 md:flex-row md:items-start">
        <AdminNav hubId={hubId} permissions={permissions} isOwner={access.isOwner} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
