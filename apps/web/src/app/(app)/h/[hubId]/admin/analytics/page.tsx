import { notFound } from 'next/navigation';
import { BarChart2, ShieldCheck, Users, Hash, Volume2 } from 'lucide-react';
import { getDb } from '@astrivo/database';
import { getHubAccess, getRoomNavigation, listMembers } from '@astrivo/core';
import { requireSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

export default async function HubAdminAnalyticsPage({
  params,
}: {
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const session = await requireSession(`/h/${hubId}/admin/analytics`);
  const db = getDb();
  const access = await getHubAccess(db, hubId, session.user.id);
  if (!access) notFound();

  const [{ categories }, members] = await Promise.all([
    getRoomNavigation(db, hubId, session.user.id),
    listMembers(db, hubId, session.user.id),
  ]);

  const textRooms = categories.reduce(
    (sum: number, c) => sum + c.rooms.filter((r) => r.kind === 'text').length,
    0,
  );
  const voiceRooms = categories.reduce(
    (sum: number, c) => sum + c.rooms.filter((r) => r.kind === 'voice').length,
    0,
  );

  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div>
        <h2 className="text-section font-semibold text-ink">Privacy-Safe Analytics</h2>
        <p className="text-meta text-muted">
          Aggregated community health statistics. Astrivo respects participant privacy: no message body
          surveillance, tracking pixels, or third-party tracking scripts.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-sm border border-line/25 bg-canvas/60 p-4">
          <div className="flex items-center justify-between text-muted">
            <span className="text-caption font-semibold uppercase tracking-wider">Total Members</span>
            <Users className="size-4 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-2 text-page font-bold text-ink">{members.length}</p>
        </div>

        <div className="rounded-sm border border-line/25 bg-canvas/60 p-4">
          <div className="flex items-center justify-between text-muted">
            <span className="text-caption font-semibold uppercase tracking-wider">Text Rooms</span>
            <Hash className="size-4 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-2 text-page font-bold text-ink">{textRooms}</p>
        </div>

        <div className="rounded-sm border border-line/25 bg-canvas/60 p-4">
          <div className="flex items-center justify-between text-muted">
            <span className="text-caption font-semibold uppercase tracking-wider">Voice Lounges</span>
            <Volume2 className="size-4 text-accent" aria-hidden="true" />
          </div>
          <p className="mt-2 text-page font-bold text-ink">{voiceRooms}</p>
        </div>
      </div>

      <div className="rounded-sm border border-line/20 bg-canvas/30 p-4 flex items-center gap-3 text-caption text-muted">
        <ShieldCheck className="size-5 text-accent shrink-0" aria-hidden="true" />
        <span>
          Astrivo follows the principle of data minimization. Inactive rooms and deleted memberships are
          reflected immediately in real-time counts.
        </span>
      </div>
    </div>
  );
}
