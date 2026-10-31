import { requireSession } from '@/lib/session';
import { SearchView } from './search-view';

export const dynamic = 'force-dynamic';

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; hubId?: string }>;
}) {
  await requireSession('/search');
  const params = await searchParams;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col p-4 md:p-8">
      <div className="mb-6 flex flex-col gap-1 border-b border-line/30 pb-4">
        <h1 className="text-page font-bold tracking-tight text-ink">Universal Search</h1>
        <p className="text-meta text-muted">
          Search across accessible Hubs, text room conversations, and members.
        </p>
      </div>

      <SearchView initialQuery={params.q ?? ''} initialHubId={params.hubId ?? null} />
    </div>
  );
}
