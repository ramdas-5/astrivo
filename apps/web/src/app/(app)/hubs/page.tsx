import Link from 'next/link';
import { Plus, UsersRound } from 'lucide-react';
import { loadAppShell } from '@/lib/server-data';
import { buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { HubSearchList } from '@/components/hub/hub-search-list';

export const metadata = { title: 'Your Hubs' };
export const dynamic = 'force-dynamic';

export default async function HubsPage() {
  // The app layout already loaded the viewer's Hubs; reuse them.
  const { hubs } = await loadAppShell('/hubs');

  return (
    <div className="scroll-contained flex-1">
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
          <Link href="/hubs/new" className={buttonClass('primary', 'sm')}>
            <Plus className="size-4" aria-hidden="true" /> New Hub
          </Link>
        </div>
      </header>

      <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
        {hubs.length === 0 ? (
          <EmptyState
            icon={<UsersRound className="size-5" aria-hidden="true" />}
            title="No Hubs yet"
            description="Create one for your community, or accept an invitation link to join one."
            action={
              <Link href="/hubs/new" className={buttonClass('primary')}>
                Create a Hub
              </Link>
            }
          />
        ) : (
          <HubSearchList initialHubs={hubs} />
        )}
      </div>
    </div>
  );
}
