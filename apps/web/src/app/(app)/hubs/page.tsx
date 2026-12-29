import Link from 'next/link';
import { Plus, Search, UsersRound } from 'lucide-react';
import { loadAppShell } from '@/lib/server-data';
import { Badge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export const metadata = { title: 'Your Hubs' };
export const dynamic = 'force-dynamic';

export default async function HubsPage() {
  // The app layout already loaded the viewer's Hubs; reuse them.
  const { hubs } = await loadAppShell('/hubs');

  return (
    <div className="scroll-contained min-h-0 flex-1">
      <header className="border-b border-line/30 bg-surface px-4 py-6 sm:px-6">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-page font-semibold">Your Hubs</h1>
            <p className="mt-1 text-meta text-muted">
              {hubs.length === 0
                ? 'You are not a member of any Hub yet.'
                : `${hubs.length} ${hubs.length === 1 ? 'community' : 'communities'}.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/search" className={buttonClass('secondary', 'sm')}>
              <Search className="size-4" aria-hidden="true" /> Search Hubs
            </Link>
            <Link href="/hubs/new" className={buttonClass('primary', 'sm')}>
              <Plus className="size-4" aria-hidden="true" /> New Hub
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
        {hubs.length === 0 ? (
          <EmptyState
            icon={<UsersRound className="size-5" aria-hidden="true" />}
            title="No Hubs yet"
            description="Create one for your community, search for a public Hub to join, or accept an invitation link."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/hubs/new" className={buttonClass('primary')}>
                  Create a Hub
                </Link>
                <Link href="/search" className={buttonClass('secondary')}>
                  Search Hubs
                </Link>
              </div>
            }
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {hubs.map((hub) => (
              <li key={hub.id}>
                <Link
                  href={`/h/${hub.id}`}
                  className="flex flex-wrap items-center gap-4 rounded-md border border-line/35 bg-surface p-4 transition-colors hover:bg-hover"
                >
                  <span className="grid size-12 shrink-0 place-items-center rounded-sm border border-accent/20 bg-accent/10 text-meta font-semibold text-accent">
                    {hub.name.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 text-meta font-semibold">
                      {hub.name}
                      {hub.isOwner ? <Badge tone="accent">Owner</Badge> : null}
                      <Badge tone={hub.visibility === 'public' ? 'success' : 'neutral'}>
                        {hub.visibility === 'public' ? 'Public' : 'Private'}
                      </Badge>
                    </span>
                    <span className="mt-0.5 line-clamp-1 block text-caption text-muted">
                      {hub.description || 'No description yet.'}
                    </span>
                    <span className="mt-1 block text-caption text-muted">
                      {hub.memberCount} {hub.memberCount === 1 ? 'member' : 'members'}
                      {hub.roleName ? ` · ${hub.roleName}` : ''}
                    </span>
                  </span>
                  <span className="text-caption text-ink-secondary">Open</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
