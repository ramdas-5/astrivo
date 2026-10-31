import { notFound } from 'next/navigation';
import Link from 'next/link';
import {
  Users,
  Hash,
  Shield,
  UserPlus,
  ArrowRight,
  ShieldAlert,
  FileText,
  Palette,
} from 'lucide-react';
import { getDb } from '@astrivo/database';
import { getHubAccess, getRoomNavigation, listMembers } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { Badge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function HubAdminOverviewPage({
  params,
}: {
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const session = await requireSession(`/h/${hubId}/admin`);
  const db = getDb();
  const access = await getHubAccess(db, hubId, session.user.id);
  if (!access) notFound();

  const [{ categories }, members] = await Promise.all([
    getRoomNavigation(db, hubId, session.user.id),
    listMembers(db, hubId, session.user.id),
  ]);

  const totalRooms = categories.reduce((sum: number, c) => sum + c.rooms.length, 0);

  return (
    <div className="flex flex-col gap-6">
      {/* Quick stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-md border border-line/30 bg-surface p-5 shadow-raised">
          <div className="flex items-center justify-between text-muted">
            <span className="text-caption font-semibold uppercase tracking-wider">Members</span>
            <Users className="size-5 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-2 text-hero font-bold text-ink">{members.length}</p>
          <p className="text-caption text-muted">Active community participants</p>
        </div>

        <div className="rounded-md border border-line/30 bg-surface p-5 shadow-raised">
          <div className="flex items-center justify-between text-muted">
            <span className="text-caption font-semibold uppercase tracking-wider">Channels</span>
            <Hash className="size-5 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-2 text-hero font-bold text-ink">{totalRooms}</p>
          <p className="text-caption text-muted">Across {categories.length} categories</p>
        </div>

        <div className="rounded-md border border-line/30 bg-surface p-5 shadow-raised">
          <div className="flex items-center justify-between text-muted">
            <span className="text-caption font-semibold uppercase tracking-wider">Visibility</span>
            <Shield className="size-5 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-2 text-section font-bold text-ink capitalize">{access.hub.visibility}</p>
          <p className="text-caption text-muted">
            {access.hub.visibility === 'public' ? 'Discoverable by all members' : 'Invitation-only'}
          </p>
        </div>
      </div>

      {/* Quick Navigation Cards */}
      <div className="rounded-md border border-line/30 bg-surface p-6 shadow-raised">
        <h2 className="text-section font-semibold text-ink mb-4">Administration Areas</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link
            href={`/h/${hubId}/admin/rooms`}
            className="flex items-center justify-between rounded-sm border border-line/30 bg-canvas/60 p-4 hover:bg-hover transition-colors"
          >
            <div className="flex items-center gap-3">
              <Hash className="size-5 text-accent" aria-hidden="true" />
              <div>
                <p className="text-meta font-semibold text-ink">Rooms & Categories</p>
                <p className="text-caption text-muted">Create text/voice channels and reorganize topics</p>
              </div>
            </div>
            <ArrowRight className="size-4 text-muted" aria-hidden="true" />
          </Link>

          <Link
            href={`/h/${hubId}/admin/roles`}
            className="flex items-center justify-between rounded-sm border border-line/30 bg-canvas/60 p-4 hover:bg-hover transition-colors"
          >
            <div className="flex items-center gap-3">
              <Shield className="size-5 text-accent" aria-hidden="true" />
              <div>
                <p className="text-meta font-semibold text-ink">Roles & Permissions</p>
                <p className="text-caption text-muted">Configure access rights without privilege escalation</p>
              </div>
            </div>
            <ArrowRight className="size-4 text-muted" aria-hidden="true" />
          </Link>

          <Link
            href={`/h/${hubId}/admin/members`}
            className="flex items-center justify-between rounded-sm border border-line/30 bg-canvas/60 p-4 hover:bg-hover transition-colors"
          >
            <div className="flex items-center gap-3">
              <Users className="size-5 text-accent" aria-hidden="true" />
              <div>
                <p className="text-meta font-semibold text-ink">Member Management</p>
                <p className="text-caption text-muted">Review members, assign roles, timeout or ban</p>
              </div>
            </div>
            <ArrowRight className="size-4 text-muted" aria-hidden="true" />
          </Link>

          <Link
            href={`/h/${hubId}/admin/moderation`}
            className="flex items-center justify-between rounded-sm border border-line/30 bg-canvas/60 p-4 hover:bg-hover transition-colors"
          >
            <div className="flex items-center gap-3">
              <ShieldAlert className="size-5 text-danger" aria-hidden="true" />
              <div>
                <p className="text-meta font-semibold text-ink">Moderation Reports</p>
                <p className="text-caption text-muted">Investigate community reports and enforce rules</p>
              </div>
            </div>
            <ArrowRight className="size-4 text-muted" aria-hidden="true" />
          </Link>

          <Link
            href={`/h/${hubId}/admin/audit`}
            className="flex items-center justify-between rounded-sm border border-line/30 bg-canvas/60 p-4 hover:bg-hover transition-colors"
          >
            <div className="flex items-center gap-3">
              <FileText className="size-5 text-accent" aria-hidden="true" />
              <div>
                <p className="text-meta font-semibold text-ink">Audit Logs</p>
                <p className="text-caption text-muted">Immutable trail of administrative decisions</p>
              </div>
            </div>
            <ArrowRight className="size-4 text-muted" aria-hidden="true" />
          </Link>

          <Link
            href={`/h/${hubId}/admin/appearance`}
            className="flex items-center justify-between rounded-sm border border-line/30 bg-canvas/60 p-4 hover:bg-hover transition-colors"
          >
            <div className="flex items-center gap-3">
              <Palette className="size-5 text-accent" aria-hidden="true" />
              <div>
                <p className="text-meta font-semibold text-ink">Hub Appearance</p>
                <p className="text-caption text-muted">Change name, slug, description, and visibility</p>
              </div>
            </div>
            <ArrowRight className="size-4 text-muted" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
