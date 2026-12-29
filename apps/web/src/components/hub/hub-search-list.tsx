'use client';

import Link from 'next/link';
import { useEffect, useId, useState } from 'react';
import { Search, UsersRound, X } from 'lucide-react';
import type { HubSummaryDto } from '@astrivo/contracts';
import { ApiError, apiFetch } from '@/lib/api-client';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClass } from '@/components/ui/button';
import { EmptyState, InlineAlert } from '@/components/ui/empty-state';
import { Spinner } from '@/components/ui/spinner';

const SEARCH_DEBOUNCE_MS = 250;

type SearchStatus = 'idle' | 'loading' | 'error';

export function HubSearchList({ initialHubs }: { initialHubs: HubSummaryDto[] }) {
  const inputId = useId();
  const [query, setQuery] = useState('');
  const [hubs, setHubs] = useState(initialHubs);
  const [activeQuery, setActiveQuery] = useState('');
  const [status, setStatus] = useState<SearchStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const trimmedQuery = query.trim();
  const visibleHubs = activeQuery ? hubs : initialHubs;
  const searching =
    trimmedQuery.length > 0 &&
    status !== 'error' &&
    (status === 'loading' || trimmedQuery !== activeQuery);

  useEffect(() => {
    if (!trimmedQuery) return;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setStatus('loading');
      setError(null);
      apiFetch<HubSummaryDto[]>(`/hubs?q=${encodeURIComponent(trimmedQuery)}`, {
        signal: controller.signal,
      })
        .then((results) => {
          if (controller.signal.aborted) return;
          setHubs(results);
          setActiveQuery(trimmedQuery);
          setStatus('idle');
        })
        .catch((caught: unknown) => {
          if (controller.signal.aborted) return;
          if (caught instanceof Error && caught.name === 'AbortError') return;
          setError(
            caught instanceof ApiError
              ? caught.message
              : 'Could not search Hubs. Check your connection and try again.',
          );
          setStatus('error');
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery, retryKey]);

  const clearSearch = () => {
    setQuery('');
    setHubs(initialHubs);
    setActiveQuery('');
    setStatus('idle');
    setError(null);
  };

  const handleQueryChange = (value: string) => {
    setQuery(value);
    if (!value.trim()) {
      setHubs(initialHubs);
      setActiveQuery('');
      setStatus('idle');
      setError(null);
      return;
    }
    if (status === 'error') {
      setStatus('idle');
      setError(null);
    }
  };

  const retrySearch = () => {
    setStatus('loading');
    setError(null);
    setRetryKey((key) => key + 1);
  };

  const countLabel = initialHubs.length === 1 ? 'Hub' : 'Hubs';

  return (
    <div className="flex flex-col gap-4">
      <form role="search" className="w-full max-w-md" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor={inputId} className="sr-only">
          Search Hubs by name
        </label>
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            id={inputId}
            type="search"
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            placeholder="Search Hubs by name…"
            maxLength={80}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            className="h-11 w-full rounded-sm border border-line bg-surface pl-10 pr-11 text-meta text-ink placeholder:text-muted transition-colors hover:border-ink-secondary focus-visible:border-focus [&::-webkit-search-cancel-button]:appearance-none"
          />
          {query ? (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Clear Hub search"
              className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-xs text-muted hover:bg-hover hover:text-ink"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </form>

      <div aria-live="polite" className="min-h-5 text-caption text-muted">
        {searching ? (
          <span className="inline-flex items-center gap-2">
            <Spinner className="size-3.5" label="Searching Hubs" /> Searching Hubs…
          </span>
        ) : status === 'error' ? (
          <span className="sr-only">Hub search failed.</span>
        ) : activeQuery ? (
          `${visibleHubs.length} of ${initialHubs.length} ${countLabel} for “${activeQuery}”`
        ) : (
          <span className="sr-only">
            {initialHubs.length} {countLabel} loaded.
          </span>
        )}
      </div>

      {status === 'error' ? (
        <InlineAlert tone="danger" title="Could not search Hubs">
          <p>{error}</p>
          <div className="mt-2">
            <Button variant="secondary" size="sm" onClick={retrySearch}>
              Try again
            </Button>
          </div>
        </InlineAlert>
      ) : !searching && activeQuery && visibleHubs.length === 0 ? (
        <EmptyState
          icon={<Search className="size-5" aria-hidden="true" />}
          title={`No Hubs match “${activeQuery}”`}
          description="Try a shorter name or check the spelling."
          action={
            <Button variant="secondary" onClick={clearSearch}>
              Clear search
            </Button>
          }
        />
      ) : visibleHubs.length > 0 ? (
        <ul
          className={`flex flex-col gap-3 transition-opacity ${searching ? 'opacity-60' : ''}`}
          aria-busy={searching || undefined}
        >
          {visibleHubs.map((hub) => (
            <li key={hub.id}>
              <div className="flex flex-wrap items-center gap-4 rounded-md border border-line/35 bg-surface p-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-sm border border-accent/20 bg-accent/10 text-meta font-semibold text-accent">
                  {hub.name.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-meta font-semibold">
                    {hub.name}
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
      ) : null}
    </div>
  );
}
