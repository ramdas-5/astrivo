import { notFound } from 'next/navigation';
import { getDb } from '@astrivo/database';
import { getRoomNavigation } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { getHubAccessCached } from '@/lib/server-data';
import { RoomsManager } from './rooms-manager';

export const dynamic = 'force-dynamic';

export default async function HubAdminRoomsPage({
  params,
}: {
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const session = await requireSession(`/h/${hubId}/admin/rooms`);
  const db = getDb();
  const access = await getHubAccessCached(hubId, session.user.id);
  if (!access) notFound();

  const { categories } = await getRoomNavigation(db, hubId, session.user.id, access);

  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div>
        <h2 className="text-section font-semibold text-ink">Rooms & Categories Administration</h2>
        <p className="text-meta text-muted">
          Organize channels, create voice/text rooms, and manage topics in {access.hub.name}.
        </p>
      </div>

      <RoomsManager hubId={hubId} initialCategories={categories} />
    </div>
  );
}
