import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Hash, Volume2, Plus, ArrowRight } from 'lucide-react';
import { getDb } from '@astrivo/database';
import { getRoomNavigation } from '@astrivo/core';
import { hasPermission } from '@astrivo/permissions';
import { requireSession } from '@/lib/session';
import { getHubAccessCached } from '@/lib/server-data';
import { Badge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function HubRoomsPage({
  params,
}: {
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const session = await requireSession(`/h/${hubId}/rooms`);
  const db = getDb();

  const access = await getHubAccessCached(hubId, session.user.id);
  if (!access) notFound();

  const canManage = hasPermission('room.create', access.subject);
  const { categories } = await getRoomNavigation(db, hubId, session.user.id, access);

  return (
    <div className="scroll-contained mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col p-4 md:p-8">
      <div className="mb-6 flex items-center justify-between gap-4 border-b border-line/30 pb-4">
        <div>
          <h1 className="text-page font-semibold tracking-tight text-ink">Room Directory</h1>
          <p className="text-meta text-muted">
            All text and voice channels in {access.hub.name} grouped by category.
          </p>
        </div>
        {canManage ? (
          <Link href={`/h/${hubId}/admin/rooms`} className={buttonClass('primary', 'md')}>
            <Plus className="size-4" aria-hidden="true" />
            Manage rooms
          </Link>
        ) : null}
      </div>

      <div className="flex flex-col gap-6">
        {categories.map((cat) => (
          <div key={cat.id} className="flex flex-col gap-3">
            <h2 className="text-caption font-semibold uppercase tracking-wider text-muted">
              {cat.name} ({cat.rooms.length})
            </h2>

            {cat.rooms.length === 0 ? (
              <div className="rounded-sm border border-dashed border-line/30 p-4 text-center text-caption text-muted">
                No rooms in this category yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {cat.rooms.map((room) => {
                  const href =
                    room.kind === 'voice'
                      ? `/h/${hubId}/voice/${room.id}`
                      : `/h/${hubId}/r/${room.id}`;
                  return (
                    <Link
                      key={room.id}
                      href={href}
                      className="flex items-center justify-between gap-3 rounded-md border border-line/35 bg-surface p-4 transition-colors hover:bg-hover"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="grid size-9 shrink-0 place-items-center rounded-xs bg-accent/10 text-accent">
                          {room.kind === 'voice' ? (
                            <Volume2 className="size-4" aria-hidden="true" />
                          ) : (
                            <Hash className="size-4" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-meta font-semibold text-ink">{room.name}</p>
                          {room.topic ? (
                            <p className="truncate text-caption text-muted">{room.topic}</p>
                          ) : (
                            <p className="text-caption text-muted capitalize">{room.kind} room</p>
                          )}
                        </div>
                      </div>

                      <ArrowRight className="size-4 text-muted shrink-0" aria-hidden="true" />
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
