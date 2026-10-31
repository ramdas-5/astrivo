import Link from 'next/link';
import { Activity, Clock, Compass, MessageSquare, Volume2 } from 'lucide-react';
import type { HubSummaryDto } from '@astrivo/contracts';
import { getDb } from '@astrivo/database';
import { listHubs } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { buttonClass } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function ActivityPage() {
  const session = await requireSession('/activity');
  const db = getDb();
  const hubs: HubSummaryDto[] = await listHubs(db, session.user.id);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col p-4 md:p-8">
      <div className="mb-6 flex flex-col gap-1 border-b border-line/30 pb-4">
        <h1 className="text-page font-bold tracking-tight text-ink">Recent Activity</h1>
        <p className="text-meta text-muted">
          Your community interactions, Hub memberships, and live room sessions.
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <div className="rounded-md border border-line/30 bg-surface p-6 shadow-raised">
          <h2 className="text-section font-semibold text-ink mb-4">Active Hub Memberships</h2>
          {hubs.length === 0 ? (
            <p className="text-meta text-muted italic">You haven&apos;t joined any Hubs yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {hubs.map((hub: HubSummaryDto) => (
                <Link
                  key={hub.id}
                  href={`/h/${hub.id}`}
                  className="flex items-center justify-between gap-3 rounded-sm border border-line/30 bg-canvas/60 p-3 hover:bg-hover transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="grid size-9 shrink-0 place-items-center rounded-xs bg-raised text-caption font-bold text-ink">
                      {hub.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-meta font-medium text-ink">{hub.name}</p>
                      <p className="truncate text-caption text-muted">/{hub.slug}</p>
                    </div>
                  </div>
                  <span className="text-caption text-accent">{hub.roleName ?? 'Member'}</span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-md border border-line/30 bg-surface p-6 shadow-raised">
          <h2 className="text-section font-semibold text-ink mb-2">Live Session Logs</h2>
          <p className="text-meta text-muted mb-4">
            Under Astrivo&apos;s privacy standard, persistent transcripts and voice recordings are not stored.
            Only ephemeral participation timestamps are kept for auditability.
          </p>
          <div className="flex items-center gap-2 text-caption text-muted border-t border-line/20 pt-4">
            <Clock className="size-4 text-accent" aria-hidden="true" />
            <span>Presence and active room status reconcile on live reconnects.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
