'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowRight, Search, UsersRound, X } from 'lucide-react';
import type {
  HubDirectoryDto,
  JoinHubResultDto,
  SearchResultsDto,
  SearchScope,
} from '@astrivo/contracts';
import { ApiError, apiFetch, errorMessage } from '@/lib/api-client';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClass } from '@/components/ui/button';
import { EmptyState, InlineAlert } from '@/components/ui/empty-state';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { FriendActionButton } from '@/components/friends/friend-action-button';
import { cn } from '@/lib/utils';

const SEARCH_DEBOUNCE_MS = 250;

type SearchStatus = 'idle' | 'loading' | 'error';

const SCOPES: Array<{ value: SearchScope; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'hubs', label: 'Hubs' },
  { value: 'users', label: 'People' },
];

function resultCountLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function SearchExplorer({
  initialQuery,
  initialScope,
  initialResults,
}: {
  initialQuery: string;
  initialScope: SearchScope;
  initialResults: SearchResultsDto;
}) {
  const router = useRouter();
  const toast = useToast();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  // The server has already rendered results for the initial query and scope.
  const lastKeyRef = useRef<string | null>(`${initialQuery.trim()}|${initialScope}`);

  const [query, setQuery] = useState(initialQuery);
  const [scope, setScope] = useState<SearchScope>(initialScope);
  const [results, setResults] = useState<SearchResultsDto>(initialResults);
  const [status, setStatus] = useState<SearchStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<{ hubId: string; message: string } | null>(null);

  const trimmedQuery = query.trim();
  const searching = status === 'loading';
  const resultsStale =
    status !== 'error' && (results.query !== trimmedQuery || results.scope !== scope);
  const busy = searching || resultsStale;

  useEffect(() => {
    const key = `${trimmedQuery}|${scope}`;
    if (retryKey === 0 && lastKeyRef.current === key) return;
    lastKeyRef.current = key;

    const controller = new AbortController();
    const params = new URLSearchParams();
    if (trimmedQuery) params.set('q', trimmedQuery);
    params.set('scope', scope);

    const timer = window.setTimeout(
      () => {
        setStatus('loading');
        setError(null);
        apiFetch<SearchResultsDto>(`/search?${params.toString()}`, {
          signal: controller.signal,
        })
          .then((data) => {
            if (controller.signal.aborted) return;
            setResults(data);
            setStatus('idle');
          })
          .catch((caught: unknown) => {
            if (controller.signal.aborted) return;
            if (caught instanceof Error && caught.name === 'AbortError') return;
            setError(
              caught instanceof ApiError
                ? caught.message
                : 'Could not search right now. Check your connection and try again.',
            );
            setStatus('error');
          });
      },
      trimmedQuery ? SEARCH_DEBOUNCE_MS : 0,
    );

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmedQuery, scope, retryKey]);

  function clearSearch() {
    setQuery('');
    setError(null);
    setStatus('idle');
    inputRef.current?.focus();
  }

  function handleQueryChange(value: string) {
    setQuery(value);
    if (status === 'error') {
      setStatus('idle');
      setError(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRetryKey((key) => key + 1);
  }

  function retrySearch() {
    setStatus('loading');
    setError(null);
    setRetryKey((key) => key + 1);
  }

  async function joinHub(hub: HubDirectoryDto) {
    setJoiningId(hub.id);
    setJoinError(null);
    try {
      const result = await apiFetch<JoinHubResultDto>(`/hubs/${hub.id}/join`, { method: 'POST' });
      toast.success(
        result.alreadyMember ? `You are already a member of ${result.hubName}.` : `Joined ${result.hubName}.`,
      );
      router.push(`/h/${hub.id}`);
      router.refresh();
    } catch (caught) {
      const message = errorMessage(caught);
      setJoinError({ hubId: hub.id, message });
      toast.error(message);
      if (caught instanceof ApiError && caught.status === 404) {
        setRetryKey((key) => key + 1);
      }
    } finally {
      setJoiningId(null);
    }
  }

  const showHubs = scope !== 'users';
  const showUsers = scope !== 'hubs';

  let summary: ReactNode = null;
  if (busy) {
    summary = (
      <span className="inline-flex items-center gap-2">
        <Spinner className="size-3.5" label="Searching" /> Searching…
      </span>
    );
  } else if (status === 'idle') {
    if (trimmedQuery) {
      const hubPart = resultCountLabel(results.hubs.length, 'Hub', 'Hubs');
      const userPart = resultCountLabel(results.users.length, 'person', 'people');
      if (scope === 'hubs') summary = `${hubPart} for “${results.query}”`;
      else if (scope === 'users') summary = `${userPart} for “${results.query}”`;
      else summary = `${hubPart} and ${userPart} for “${results.query}”`;
    } else if (showHubs) {
      summary = `${resultCountLabel(results.hubs.length, 'public Hub', 'public Hubs')} available`;
    } else {
      summary = 'Search by username or display name.';
    }
  }

  return (
    <div className="scroll-contained min-h-0 flex-1">
      <header className="border-b border-line/30 bg-surface px-4 py-6 sm:px-6">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
          <div>
            <h1 className="text-page font-semibold">Search &amp; Discover</h1>
            <p className="mt-1 text-meta text-muted">
              Browse public Hubs to join, or find people by username or display name.
            </p>
          </div>

          <form role="search" onSubmit={handleSubmit} className="flex flex-col gap-3">
            <label htmlFor={inputId} className="sr-only">
              Search public Hubs by name, or people by username or display name
            </label>
            <div className="flex flex-wrap gap-2">
              <div className="relative min-w-0 flex-1 basis-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  ref={inputRef}
                  id={inputId}
                  type="search"
                  value={query}
                  onChange={(event) => handleQueryChange(event.target.value)}
                  placeholder="Search Hubs by name, or people by username or display name…"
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
                    aria-label="Clear search"
                    className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-xs text-muted hover:bg-hover hover:text-ink"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
              <Button type="submit" variant="primary" loading={busy} loadingLabel="Searching…">
                Search
              </Button>
            </div>
          </form>

          <div role="group" aria-label="Search scope" className="flex flex-wrap gap-1.5">
            {SCOPES.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={scope === option.value}
                onClick={() => setScope(option.value)}
                className={cn(
                  'h-8 rounded-xs border px-3 text-meta transition-colors',
                  scope === option.value
                    ? 'border-accent/40 bg-accent/10 font-medium text-accent shadow-pressed'
                    : 'border-line/40 bg-surface text-ink-secondary hover:bg-hover hover:text-ink',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 py-6 sm:px-6">
        <div aria-live="polite" className="min-h-5 text-caption text-muted">
          {status === 'error' ? <span className="sr-only">Search failed.</span> : summary}
        </div>

        {status === 'error' ? (
          <InlineAlert tone="danger" title="Could not complete your search">
            <p>{error}</p>
            <div className="mt-2">
              <Button variant="secondary" size="sm" onClick={retrySearch}>
                Try again
              </Button>
            </div>
          </InlineAlert>
        ) : (
          <div
            className={cn('flex flex-col gap-8 transition-opacity', busy && 'opacity-60')}
            aria-busy={busy || undefined}
          >
            {showHubs ? (
              <HubsSection
                hubs={results.hubs}
                query={trimmedQuery}
                searching={busy}
                joiningId={joiningId}
                joinError={joinError}
                onJoin={joinHub}
                onClear={clearSearch}
              />
            ) : null}
            {showUsers ? (
              <PeopleSection users={results.users} query={trimmedQuery} searching={busy} />
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

function HubsSection({
  hubs,
  query,
  searching,
  joiningId,
  joinError,
  onJoin,
  onClear,
}: {
  hubs: HubDirectoryDto[];
  query: string;
  searching: boolean;
  joiningId: string | null;
  joinError: { hubId: string; message: string } | null;
  onJoin: (hub: HubDirectoryDto) => void;
  onClear: () => void;
}) {
  return (
    <section aria-labelledby="search-hubs-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="search-hubs-heading" className="text-section font-semibold">
          {query ? 'Hubs' : 'Available Hubs'}
        </h2>
        {!query ? (
          <Link href="/hubs/new" className="text-caption text-ink-secondary hover:text-ink">
            Create a public Hub
          </Link>
        ) : null}
      </div>

      {!searching && query && hubs.length === 0 ? (
        <div className="mt-3 rounded-md border border-line/35 bg-surface">
          <EmptyState
            icon={<Search className="size-5" aria-hidden="true" />}
            title={`No Hubs match “${query}”`}
            description="Try a shorter Hub name, or switch the scope to People to search for someone."
            action={
              <Button variant="secondary" size="sm" onClick={onClear}>
                Clear search
              </Button>
            }
          />
        </div>
      ) : !searching && !query && hubs.length === 0 ? (
        <div className="mt-3 rounded-md border border-line/35 bg-surface">
          <EmptyState
            icon={<Search className="size-5" aria-hidden="true" />}
            title="No public Hubs yet"
            description="No one has listed a public Hub yet. Create one and set its visibility to Public so others can find it."
            action={
              <Link href="/hubs/new" className={buttonClass('primary', 'sm')}>
                Create a Hub
              </Link>
            }
          />
        </div>
      ) : hubs.length === 0 ? (
        <p className="mt-3 text-meta text-muted">Searching for public Hubs…</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {hubs.map((hub) => {
            const isMember = hub.isMember || hub.isOwner;
            return (
              <li key={hub.id}>
                <div className="flex flex-wrap items-center gap-4 rounded-md border border-line/35 bg-surface p-4">
                  <span className="grid size-12 shrink-0 place-items-center rounded-sm border border-accent/20 bg-accent/10 text-meta font-semibold text-accent">
                    {hub.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-meta font-semibold">
                      {hub.name}
                      {hub.isOwner ? (
                        <Badge tone="accent">Owner</Badge>
                      ) : hub.isMember ? (
                        <Badge tone="accent">Member</Badge>
                      ) : (
                        <Badge tone="success">Public</Badge>
                      )}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-caption text-muted">
                      {hub.description || 'No description yet.'}
                    </p>
                    <p className="mt-1 text-caption text-muted">
                      {resultCountLabel(hub.memberCount, 'member', 'members')}
                    </p>
                  </div>
                  {isMember ? (
                    <Link href={`/h/${hub.id}`} className={buttonClass('secondary', 'sm')}>
                      Open
                    </Link>
                  ) : (
                    <div className="flex flex-col items-end gap-1">
                      <Button
                        variant="primary"
                        size="sm"
                        loading={joiningId === hub.id}
                        loadingLabel="Joining…"
                        onClick={() => onJoin(hub)}
                      >
                        Join Hub
                      </Button>
                      {joinError?.hubId === hub.id ? (
                        <p role="alert" className="max-w-52 text-right text-caption text-danger">
                          {joinError.message}
                        </p>
                      ) : null}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function PeopleSection({
  users,
  query,
  searching,
}: {
  users: SearchResultsDto['users'];
  query: string;
  searching: boolean;
}) {
  return (
    <section aria-labelledby="search-people-heading">
      <h2 id="search-people-heading" className="text-section font-semibold">
        People
      </h2>

      {!query ? (
        <div className="mt-3 flex items-start gap-3 rounded-md border border-line/35 bg-surface p-5">
          <span className="grid size-10 shrink-0 place-items-center rounded-sm border border-accent/20 bg-accent/10 text-accent">
            <UsersRound className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-meta font-medium text-ink">Find people on Astrivo</p>
            <p className="mt-0.5 text-caption text-muted">
              Type a username or display name in the search field to find people.
            </p>
          </div>
        </div>
      ) : !searching && users.length === 0 ? (
        <div className="mt-3 rounded-md border border-line/35 bg-surface">
          <EmptyState
            icon={<UsersRound className="size-5" aria-hidden="true" />}
            title={`No people found for “${query}”`}
            description="Check the spelling, or try a different username or display name."
          />
        </div>
      ) : users.length === 0 ? (
        <p className="mt-3 text-meta text-muted">Searching for people…</p>
      ) : (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {users.map((user) => (
            <li key={user.id}>
              <div className="flex h-full flex-col gap-3 rounded-md border border-line/35 bg-surface p-4 transition-colors hover:bg-hover">
                <Link
                  href={`/u/${encodeURIComponent(user.username)}`}
                  className="flex items-start gap-3 rounded-sm focus-visible:outline-none"
                >
                  <Avatar name={user.displayName} color={user.color} size="md" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-meta font-semibold">{user.displayName}</span>
                    <span className="block truncate text-caption text-muted">@{user.username}</span>
                    <span className="mt-1 line-clamp-2 block text-caption text-muted">
                      {user.bio || 'No bio yet.'}
                    </span>
                  </span>
                  <ArrowRight className="mt-1 size-4 shrink-0 text-muted" aria-hidden="true" />
                </Link>
                {user.friendshipStatus && user.friendshipStatus !== 'none' ? (
                  <div className="mt-auto flex items-center justify-end">
                    <FriendActionButton
                      user={user}
                      initialStatus={user.friendshipStatus}
                      initialRequestId={user.friendshipRequestId ?? null}
                    />
                  </div>
                ) : (
                  <div className="mt-auto flex items-center justify-end">
                    <FriendActionButton user={user} initialStatus="none" />
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
