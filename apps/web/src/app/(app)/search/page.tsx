import { searchQuerySchema, searchScopeSchema } from '@astrivo/contracts';
import { searchDirectory } from '@astrivo/core';
import { getDb } from '@astrivo/database';
import { loadAppShell } from '@/lib/server-data';
import { SearchExplorer } from './search-explorer';

export const metadata = { title: 'Search & Discover' };
export const dynamic = 'force-dynamic';

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; scope?: string | string[] }>;
}) {
  const { session } = await loadAppShell('/search');
  const params = await searchParams;

  const rawQuery = typeof params.q === 'string' ? params.q : undefined;
  const rawScope = typeof params.scope === 'string' ? params.scope : undefined;

  const parsedQuery = searchQuerySchema.safeParse(rawQuery);
  const initialQuery = parsedQuery.success ? (parsedQuery.data ?? '') : '';
  const parsedScope = searchScopeSchema.safeParse(rawScope);
  const initialScope = parsedScope.success ? parsedScope.data : 'all';

  const initialResults = await searchDirectory(getDb(), session.user.id, {
    query: initialQuery,
    scope: initialScope,
  });

  return (
    <SearchExplorer
      initialQuery={initialQuery}
      initialScope={initialScope}
      initialResults={initialResults}
    />
  );
}
