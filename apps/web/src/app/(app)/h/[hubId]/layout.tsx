import Link from 'next/link';
import type { ReactNode } from 'react';
import { loadHubShell } from '@/lib/server-data';
import { HubSidebar } from '@/components/hub/hub-sidebar';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LockKeyhole } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function HubLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const result = await loadHubShell(hubId);

  if (!result.ok) {
    return (
      <div className="scroll-contained flex min-h-0 flex-1 items-center justify-center p-6">
        <div className="w-full max-w-md rounded-md border border-line/35 bg-surface p-6 shadow-raised">
          <EmptyState
            icon={<LockKeyhole className="size-5" aria-hidden="true" />}
            title="This Hub is not available"
            description={
              result.reason === 'missing'
                ? 'It may have been deleted, or the link is wrong.'
                : 'It may be private, or you may have left or been removed. Public Hubs can be found in Search.'
            }
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/search">
                  <Button variant="secondary">Search Hubs</Button>
                </Link>
                <Link href="/hubs">
                  <Button variant="secondary">Your Hubs</Button>
                </Link>
                <Link href="/home">
                  <Button>Go home</Button>
                </Link>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const { hub, categories, memberCount, permissions } = result.data;

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <HubSidebar
        hub={hub}
        categories={categories}
        memberCount={memberCount}
        permissions={permissions}
      />
      <main id="main-content" className="flex min-h-0 min-w-0 flex-1 flex-col">
        {children}
      </main>
    </div>
  );
}
