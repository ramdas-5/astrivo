import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Users, Hash, ShieldCheck, UserPlus, ArrowRight } from 'lucide-react';
import { getDb } from '@astrivo/database';
import { hasPermission } from '@astrivo/permissions';
import { getRoomNavigation, listMembers } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { getHubAccessCached } from '@/lib/server-data';
import { HubVisibilityForm } from './hub-visibility-form';

export const dynamic = 'force-dynamic';

export default async function HubAdminOverviewPage({
  params,
}: {
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const session = await requireSession(`/h/${hubId}/admin`);
  const db = getDb();
  const access = await getHubAccessCached(hubId, session.user.id);
  if (!access) notFound();

  const [{ categories }, members] = await Promise.all([
    getRoomNavigation(db, hubId, session.user.id, access),
    listMembers(db, hubId, session.user.id, access),
  ]);

  const totalRooms = categories.reduce((sum: number, c) => sum + c.rooms.length, 0);
  const canManageHub = hasPermission('hub.manage', access.subject);
  const isPublic = access.hub.visibility === 'public';

  return (
    <div className="flex flex-col gap-6">
      {/* Quick stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-md border border-line/30 bg-surface p-5 shadow-raised">
          <div className="flex items-center justify-between text-muted">
            <span className="text-caption font-semibold uppercase tracking-wider">Members</span>
            <Users className="size-5 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-2 text-hero font-semibold text-ink">{members.length}</p>
          <p className="text-caption text-muted">Active community participants</p>
        </div>

        <div className="rounded-md border border-line/30 bg-surface p-5 shadow-raised">
          <div className="flex items-center justify-between text-muted">
            <span className="text-caption font-semibold uppercase tracking-wider">Rooms</span>
            <Hash className="size-5 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-2 text-hero font-semibold text-ink">{totalRooms}</p>
          <p className="text-caption text-muted">Across {categories.length} categories</p>
        </div>

        <div className="rounded-md border border-line/30 bg-surface p-5 shadow-raised">
          <div className="flex items-center justify-between text-muted">
            <span className="text-caption font-semibold uppercase tracking-wider">Visibility</span>
            <ShieldCheck className="size-5 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-2 text-section font-semibold text-ink">
            {isPublic ? 'Public' : 'Private'}
          </p>
          <p className="text-caption text-muted">
            {isPublic ? 'Listed in Search and open to join' : 'Invitation-only'}
          </p>
        </div>
      </div>

      {canManageHub ? (
        <section className="rounded-md border border-line/30 bg-surface p-6 shadow-raised">
          <HubVisibilityForm hubId={hubId} visibility={access.hub.visibility} />
        </section>
      ) : null}

      {/* Quick Navigation Cards */}
      <div className="rounded-md border border-line/30 bg-surface p-6 shadow-raised">
        <h2 className="mb-4 text-section font-semibold text-ink">Administration Areas</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link
            href={`/h/${hubId}/admin/rooms`}
            className="flex items-center justify-between rounded-sm border border-line/30 bg-canvas p-4 transition-colors hover:bg-hover"
          >
            <div className="flex items-center gap-3">
              <Hash className="size-5 text-accent" aria-hidden="true" />
              <div>
                <p className="text-meta font-semibold text-ink">Rooms & Categories</p>
                <p className="text-caption text-muted">Create text/voice rooms and reorganize topics</p>
              </div>
            </div>
            <ArrowRight className="size-4 text-muted" aria-hidden="true" />
          </Link>

          <Link
            href={`/h/${hubId}/admin/roles`}
            className="flex items-center justify-between rounded-sm border border-line/30 bg-canvas p-4 transition-colors hover:bg-hover"
          >
            <div className="flex items-center gap-3">
              <ShieldCheck className="size-5 text-accent" aria-hidden="true" />
              <div>
                <p className="text-meta font-semibold text-ink">Roles & Permissions</p>
                <p className="text-caption text-muted">Configure access rights without privilege escalation</p>
              </div>
            </div>
            <ArrowRight className="size-4 text-muted" aria-hidden="true" />
          </Link>

          <Link
            href={`/h/${hubId}/admin/members`}
            className="flex items-center justify-between rounded-sm border border-line/30 bg-canvas p-4 transition-colors hover:bg-hover"
          >
            <div className="flex items-center gap-3">
              <Users className="size-5 text-accent" aria-hidden="true" />
              <div>
                <p className="text-meta font-semibold text-ink">Member Management</p>
                <p className="text-caption text-muted">Review members, assign roles, kick or ban</p>
              </div>
            </div>
            <ArrowRight className="size-4 text-muted" aria-hidden="true" />
          </Link>

          <Link
            href={`/h/${hubId}/admin/invites`}
            className="flex items-center justify-between rounded-sm border border-line/30 bg-canvas p-4 transition-colors hover:bg-hover"
          >
            <div className="flex items-center gap-3">
              <UserPlus className="size-5 text-accent" aria-hidden="true" />
              <div>
                <p className="text-meta font-semibold text-ink">Invitations</p>
                <p className="text-caption text-muted">Create and revoke invitation links for the Hub</p>
              </div>
            </div>
            <ArrowRight className="size-4 text-muted" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
