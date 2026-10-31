import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Calendar, Clock, MapPin } from 'lucide-react';
import { getDb } from '@astrivo/database';
import { getHubAccess } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { buttonClass } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function HubEventDetailPage({
  params,
}: {
  params: Promise<{ hubId: string; eventId: string }>;
}) {
  const { hubId, eventId } = await params;
  const session = await requireSession(`/h/${hubId}/events/${eventId}`);
  const access = await getHubAccess(getDb(), hubId, session.user.id);
  if (!access) notFound();

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col p-4 md:p-8">
      <div className="mb-6 flex items-center gap-3 border-b border-line/30 pb-4">
        <Link
          href={`/h/${hubId}/events`}
          className="grid size-9 place-items-center rounded-sm text-ink-secondary hover:bg-hover hover:text-ink"
          aria-label="Back to events"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Link>
        <div>
          <h1 className="text-page font-bold tracking-tight text-ink">Event Details</h1>
          <p className="text-meta text-muted">{access.hub.name}</p>
        </div>
      </div>

      <div className="rounded-md border border-line/30 bg-surface p-6 shadow-raised flex flex-col gap-4">
        <h2 className="text-section font-semibold text-ink">Community Session</h2>
        <div className="flex flex-col gap-2 text-meta text-muted">
          <div className="flex items-center gap-2">
            <Calendar className="size-4 text-accent" aria-hidden="true" />
            <span>Scheduled in voice channel</span>
          </div>
        </div>
        <p className="text-body text-ink mt-2">
          Drop into the designated voice room at the start time to participate.
        </p>
        <div className="pt-4 border-t border-line/25 flex justify-end">
          <Link href={`/h/${hubId}`} className={buttonClass('primary', 'md')}>
            Return to Hub
          </Link>
        </div>
      </div>
    </div>
  );
}
