import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Calendar, Clock, Plus, Users } from 'lucide-react';
import { getDb } from '@astrivo/database';
import { getHubAccess } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { EmptyState } from '@/components/ui/empty-state';
import { Badge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function HubEventsPage({
  params,
}: {
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const session = await requireSession(`/h/${hubId}/events`);
  const access = await getHubAccess(getDb(), hubId, session.user.id);
  if (!access) notFound();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col p-4 md:p-8">
      <div className="mb-6 flex items-center justify-between gap-4 border-b border-line/30 pb-4">
        <div>
          <h1 className="text-page font-bold tracking-tight text-ink">Events & Meetups</h1>
          <p className="text-meta text-muted">
            Scheduled voice discussions, study sessions, and community activities in {access.hub.name}.
          </p>
        </div>
      </div>

      <EmptyState
        title="No scheduled events"
        description="There are no upcoming scheduled events for this Hub. Check back later or start an ad-hoc session in any open voice room."
        icon={<Calendar className="size-6 text-accent" aria-hidden="true" />}
      />
    </div>
  );
}
