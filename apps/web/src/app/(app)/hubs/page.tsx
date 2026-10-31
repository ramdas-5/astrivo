import Link from 'next/link';
import { Plus, UsersRound } from 'lucide-react';
import { featureFlags, listHubs } from '@astrivo/core';
import { getDb } from '@astrivo/database';
import { requireSession } from '@/lib/session';
import { Badge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export const metadata = { title: 'Your Hubs' };
export const dynamic = 'force-dynamic';

export default async function HubsPage() {
  const session = await requireSession('/hubs');
  const hubs = await listHubs(getDb(), session.user.id);
  const discovery = featureFlags().discovery;

  return (
    <div className="scroll-contained flex-1">
      <header className="border-b border-line/25 bg-sidebar/40 px-4 py-6 sm:px-6">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-page font-semibold">Your Hubs</h1>
            <p className="mt-1 text-meta text-muted">
              {hubs.length === 0
                ? 'You are not a member of any Hub yet.'
                : `${hubs.length} ${hubs.length === 1 ? 'community' : 'communities'}.`}
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/hubs/new" className={buttonClass('primary', 'sm')}>
              <Plus className="size-4" aria-hidden="true" /> New Hub
            </Link>
            {discovery ? (
              <Link href="/discover" className={buttonClass('secondary', 'sm')}>
                Discover
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
        {hubs.length === 0 ? (
          <EmptyState
            icon={<UsersRound className="size-5" aria-hidden="true" />}
            title="No Hubs yet"
            description="Create one for your community, or join a public Hub from discovery."
            action={
              <div className="flex justify-center gap-2">
                <Link href="/hubs/new" className={buttonClass('primary')}>
                  Create a Hub
                </Link>
                {discovery ? (
                  <Link href="/discover" className={buttonClass('secondary')}>
                    Browse discovery
                  </Link>
                ) : null}
              </div>
            }
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {hubs.map((hub) => (
              <li key={hub.id}>
                <div className="flex flex-wrap items-center gap-4 rounded-md border border-line/35 bg-surface p-4">
                  <span className="grid size-12 shrink-0 place-items-center rounded-sm border border-line/40 bg-raised text-meta font-semibold">
                    {hub.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-meta font-semibold">
                      {hub.name}
                      <Badge tone={hub.visibility === 'public' ? 'success' : 'neutral'}>
                        {hub.visibility === 'public' ? 'Public' : 'Private'}
                      </Badge>
                      {hub.isOwner ? <Badge tone="accent">Owner</Badge> : null}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-caption text-muted">
                      {hub.description || 'No description yet.'}
                    </p>
                    <p className="mt-1 text-caption text-muted">
                      {hub.memberCount} {hub.memberCount === 1 ? 'member' : 'members'}
                      {hub.roleName ? ` · ${hub.roleName}` : ''}
                    </p>
                  </div>
                  <Link href={`/h/${hub.id}`} className={buttonClass('secondary', 'sm')}>
                    Open
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
