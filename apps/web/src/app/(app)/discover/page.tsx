import Link from 'next/link';
import { Compass, Search, UsersRound } from 'lucide-react';
import { featureFlags, listHubs, listPublicHubs } from '@astrivo/core';
import { getDb } from '@astrivo/database';
import { requireSession } from '@/lib/session';
import { Badge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { JoinHubButton } from '@/components/hub/join-hub-button';

export const metadata = { title: 'Discover Hubs' };
export const dynamic = 'force-dynamic';

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await requireSession('/discover');
  const params = await searchParams;
  const query = typeof params.q === 'string' ? params.q.trim().slice(0, 60) : '';
  const db = getDb();
  const [publicHubs, memberships] = await Promise.all([
    featureFlags().discovery ? listPublicHubs(db, 60) : Promise.resolve([]),
    listHubs(db, session.user.id),
  ]);
  const joined = new Set(memberships.map((hub) => hub.id));
  const filtered = query
    ? publicHubs.filter(
        (hub) =>
          hub.name.toLowerCase().includes(query.toLowerCase()) ||
          (hub.description ?? '').toLowerCase().includes(query.toLowerCase()),
      )
    : publicHubs;

  return (
    <div className="scroll-contained flex-1">
      <header className="border-b border-line/25 bg-sidebar/40 px-4 py-6 sm:px-6">
        <div className="mx-auto w-full max-w-4xl">
          <h1 className="flex items-center gap-2 text-page font-semibold">
            <Compass className="size-6 text-accent" aria-hidden="true" /> Discover Hubs
          </h1>
          <p className="mt-1 max-w-2xl text-meta text-muted">
            Public Hubs that anyone can join. Private Hubs stay invisible here and require an
            invite.
          </p>
          <form action="/discover" method="get" className="mt-4 flex max-w-md gap-2">
            <label htmlFor="hub-search" className="sr-only">
              Search public Hubs
            </label>
            <span className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="hub-search"
                name="q"
                defaultValue={query}
                placeholder="Search public Hubs"
                maxLength={60}
                className="h-10 w-full rounded-sm border border-line/45 bg-canvas pl-9 pr-3 text-meta"
              />
            </span>
            <button type="submit" className={buttonClass('secondary', 'md')}>
              Search
            </button>
          </form>
        </div>
      </header>

      <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
        {!featureFlags().discovery ? (
          <EmptyState
            icon={<Compass className="size-5" aria-hidden="true" />}
            title="Discovery is turned off"
            description="This deployment has disabled public Hub discovery. You can still join with an invite link."
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<UsersRound className="size-5" aria-hidden="true" />}
            title={query ? 'No matching public Hubs' : 'No public Hubs yet'}
            description={
              query
                ? 'Try a shorter search or browse everything.'
                : 'When someone makes a Hub public, it appears here. Private communities are never listed.'
            }
            action={
              query ? (
                <Link href="/discover" className={buttonClass('secondary')}>
                  Clear search
                </Link>
              ) : undefined
            }
          />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {filtered.map((hub) => (
              <li
                key={hub.id}
                className="flex flex-col gap-3 rounded-md border border-line/35 bg-surface p-4"
              >
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-sm border border-line/40 bg-raised text-meta font-semibold">
                    {hub.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-meta font-semibold">{hub.name}</p>
                    <p className="text-caption text-muted">
                      {hub.memberCount} {hub.memberCount === 1 ? 'member' : 'members'}
                    </p>
                  </div>
                </div>
                <p className="line-clamp-3 min-h-12 text-caption text-ink-secondary">
                  {hub.description || 'No description yet.'}
                </p>
                <div className="mt-auto flex items-center justify-between gap-2">
                  <Badge tone="success">Public</Badge>
                  {joined.has(hub.id) ? (
                    <Link href={`/h/${hub.id}`} className={buttonClass('secondary', 'sm')}>
                      Open
                    </Link>
                  ) : (
                    <JoinHubButton hubId={hub.id} hubName={hub.name} />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
