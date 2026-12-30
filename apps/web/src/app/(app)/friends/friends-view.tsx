'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  Clock,
  MessageCircle,
  Search,
  UserMinus,
  UserPlus,
  UsersRound,
  X,
} from 'lucide-react';
import type {
  FriendDto,
  FriendsOverviewDto,
  SearchResultsDto,
  UserSummaryDto,
} from '@astrivo/contracts';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { formatRelative } from '@/lib/utils';
import { notifySocialChanged } from '@/lib/social-events';
import { useRealtime } from '@/components/realtime/realtime-provider';
import { FriendActionButton } from '@/components/friends/friend-action-button';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button, buttonClass } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { EmptyState, InlineAlert } from '@/components/ui/empty-state';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';

const SEARCH_DEBOUNCE_MS = 250;

export function FriendsView({ initialOverview }: { initialOverview: FriendsOverviewDto }) {
  const realtime = useRealtime();
  const toast = useToast();
  const [overview, setOverview] = useState(initialOverview);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<FriendDto | null>(null);
  const [removing, setRemoving] = useState(false);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserSummaryDto[]>([]);
  const [searchState, setSearchState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchRetryKey, setSearchRetryKey] = useState(0);
  const refreshCounter = useRef(0);

  const refresh = useCallback(async () => {
    const ticket = ++refreshCounter.current;
    try {
      const data = await apiFetch<FriendsOverviewDto>('/friends');
      if (ticket !== refreshCounter.current) return;
      setOverview(data);
      setRefreshError(null);
    } catch (error) {
      if (ticket !== refreshCounter.current) return;
      setRefreshError(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    if (realtime.status !== 'online') return;
    const offFriends = realtime.subscribe('friends:updated', () => {
      void refresh();
    });
    const offPresence = realtime.subscribe('presence:changed', (event) => {
      const payload = event.payload as {
        userId?: string;
        online?: boolean;
        lastSeenAt?: string | null;
      };
      if (!payload?.userId) return;
      setOverview((current) => {
        let changed = false;
        const friends = current.friends.map((friend) => {
          if (friend.id !== payload.userId) return friend;
          changed = true;
          return {
            ...friend,
            online: Boolean(payload.online),
            lastSeenAt: payload.lastSeenAt ?? friend.lastSeenAt,
          };
        });
        if (!changed) return current;
        friends.sort((a, b) => {
          if (a.online !== b.online) return a.online ? -1 : 1;
          return a.displayName.localeCompare(b.displayName);
        });
        return { ...current, friends };
      });
    });
    return () => {
      offFriends();
      offPresence();
    };
  }, [realtime, refresh]);

  useEffect(() => {
    if (realtime.status !== 'online' || realtime.epoch === 0) return;
    const timer = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(timer);
  }, [realtime.status, realtime.epoch, refresh]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;
    const controller = new AbortController();
    const timer = window.setTimeout(
      () => {
        setSearchState('loading');
        setSearchError(null);
        apiFetch<SearchResultsDto>(
          `/search?scope=users&q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal },
        )
          .then((data) => {
            if (controller.signal.aborted) return;
            setResults(data.users);
            setSearchState('idle');
          })
          .catch((error: unknown) => {
            if (controller.signal.aborted) return;
            if (error instanceof Error && error.name === 'AbortError') return;
            setSearchState('error');
            setSearchError(errorMessage(error));
          });
      },
      searchRetryKey > 0 && trimmed ? 0 : SEARCH_DEBOUNCE_MS,
    );
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, searchRetryKey]);

  function onSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearchRetryKey((key) => key + 1);
  }

  async function respondRequest(
    id: string,
    action: 'accept' | 'decline' | 'cancel',
  ): Promise<void> {
    setBusyId(id);
    try {
      if (action === 'cancel') {
        await apiFetch(`/friends/requests/${id}`, { method: 'DELETE' });
        toast.success('Friend request cancelled.');
      } else {
        await apiFetch(`/friends/requests/${id}/${action}`, { method: 'POST' });
        toast.success(action === 'accept' ? 'Friend request accepted. Your private chat is ready.' : 'Friend request declined.');
      }
      await refresh();
      notifySocialChanged();
      if (query.trim()) setSearchRetryKey((key) => key + 1);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusyId(null);
    }
  }

  async function confirmRemove() {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await apiFetch(`/friends/${removeTarget.id}`, { method: 'DELETE' });
      toast.success(`Removed ${removeTarget.displayName} from your friends.`);
      setRemoveTarget(null);
      await refresh();
      notifySocialChanged();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setRemoving(false);
    }
  }

  const trimmedQuery = query.trim();
  const searching = searchState === 'loading';

  return (
    <div className="scroll-contained min-h-0 flex-1">
      <header className="border-b border-line/30 bg-surface px-4 py-6 sm:px-6">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-caption uppercase tracking-wide text-muted">People</p>
            <h1 className="mt-1 text-page font-semibold">Friends</h1>
            <p className="mt-1 text-meta text-muted">
              Find people by username, send friend requests, and see who is online.
            </p>
          </div>
          <Link href="/search?scope=users" className={buttonClass('secondary', 'sm')}>
            <Search className="size-4" aria-hidden="true" /> Search all people
          </Link>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6">
        {refreshError ? (
          <InlineAlert tone="danger" title="Could not refresh friends">
            <p>{refreshError}</p>
            <div className="mt-2">
              <Button variant="secondary" size="sm" onClick={() => void refresh()}>
                Try again
              </Button>
            </div>
          </InlineAlert>
        ) : null}

        <section
          aria-labelledby="find-friends-heading"
          className="rounded-md border border-line/35 bg-surface p-4 sm:p-5"
        >
          <h2 id="find-friends-heading" className="text-section font-semibold">
            Find people
          </h2>
          <p className="mt-1 text-caption text-muted">
            Search by username or display name, then send a friend request.
          </p>
          <form role="search" onSubmit={onSearchSubmit} className="mt-3 flex flex-wrap gap-2">
            <label htmlFor="friend-search" className="sr-only">
              Search people by username or display name
            </label>
            <div className="relative min-w-0 flex-1 basis-56">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="friend-search"
                type="search"
                value={query}
                onChange={(event) => {
                  const next = event.target.value.slice(0, 80);
                  setQuery(next);
                  if (next.trim().length === 0) {
                    setResults([]);
                    setSearchState('idle');
                    setSearchError(null);
                  } else if (searchState === 'error') {
                    setSearchState('idle');
                  }
                }}
                placeholder="Search by username, e.g. mira-demo"
                autoComplete="off"
                spellCheck={false}
                maxLength={80}
                className="h-10 w-full rounded-sm border border-line bg-canvas pl-9 pr-3 text-meta text-ink placeholder:text-muted transition-colors hover:border-ink-secondary focus-visible:border-focus [&::-webkit-search-cancel-button]:appearance-none"
              />
            </div>
            <Button type="submit" variant="secondary" loading={searching} loadingLabel="Searching…">
              Search
            </Button>
          </form>

          <div aria-live="polite" className="mt-3 min-h-5 text-caption text-muted">
            {searching ? (
              <span className="inline-flex items-center gap-2">
                <Spinner className="size-3.5" label="Searching" /> Searching people…
              </span>
            ) : trimmedQuery && searchState === 'idle' ? (
              results.length === 0
                ? `No people found for “${trimmedQuery}”.`
                : `${results.length} ${results.length === 1 ? 'person' : 'people'} found for “${trimmedQuery}”.`
            ) : null}
          </div>

          {searchState === 'error' ? (
            <div className="mt-2">
              <InlineAlert tone="danger" title="Search failed">
                <p>{searchError}</p>
                <div className="mt-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearchState('idle');
                      setSearchRetryKey((key) => key + 1);
                    }}
                  >
                    Try again
                  </Button>
                </div>
              </InlineAlert>
            </div>
          ) : trimmedQuery && searchState === 'idle' && results.length === 0 ? (
            <EmptyState
              icon={<UserPlus className="size-5" aria-hidden="true" />}
              title={`No people match “${trimmedQuery}”`}
              description="Usernames can contain letters, numbers, dots, underscores and hyphens. Check the spelling and try again."
            />
          ) : results.length > 0 ? (
            <ul className="mt-2 flex flex-col gap-2">
              {results.map((person) => (
                <li
                  key={person.id}
                  className="flex flex-wrap items-center gap-3 rounded-sm border border-line/30 bg-canvas p-3"
                >
                  <Avatar name={person.displayName} color={person.color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/u/${encodeURIComponent(person.username)}`}
                      className="block truncate text-meta font-semibold hover:text-accent"
                    >
                      {person.displayName}
                    </Link>
                    <p className="truncate text-caption text-muted">@{person.username}</p>
                  </div>
                  <FriendActionButton
                    user={person}
                    initialStatus={person.friendshipStatus ?? 'none'}
                    initialRequestId={person.friendshipRequestId ?? null}
                    onChanged={() => {
                      void refresh();
                      setSearchRetryKey((key) => key + 1);
                    }}
                  />
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        {overview.incoming.length > 0 ? (
          <section aria-labelledby="incoming-requests-heading">
            <div className="flex items-center gap-2">
              <h2 id="incoming-requests-heading" className="text-section font-semibold">
                Friend requests
              </h2>
              <Badge tone="accent">{overview.incoming.length}</Badge>
            </div>
            <ul className="mt-3 flex flex-col gap-2">
              {overview.incoming.map((request) => (
                <li
                  key={request.id}
                  className="flex flex-wrap items-center gap-3 rounded-md border border-accent/30 bg-surface p-4 shadow-raised"
                >
                  <Avatar name={request.user.displayName} color={request.user.color} size="md" />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/u/${encodeURIComponent(request.user.username)}`}
                      className="block truncate text-meta font-semibold hover:text-accent"
                    >
                      {request.user.displayName}
                    </Link>
                    <p className="truncate text-caption text-muted">
                      @{request.user.username} · requested {formatRelative(request.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      loading={busyId === request.id}
                      loadingLabel="Accepting…"
                      onClick={() => void respondRequest(request.id, 'accept')}
                    >
                      <Check className="size-4" aria-hidden="true" /> Accept
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busyId === request.id}
                      onClick={() => void respondRequest(request.id, 'decline')}
                    >
                      <X className="size-4" aria-hidden="true" /> Decline
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {overview.outgoing.length > 0 ? (
          <section aria-labelledby="outgoing-requests-heading">
            <h2 id="outgoing-requests-heading" className="text-section font-semibold">
              Sent requests
            </h2>
            <ul className="mt-3 flex flex-col gap-2">
              {overview.outgoing.map((request) => (
                <li
                  key={request.id}
                  className="flex flex-wrap items-center gap-3 rounded-md border border-line/35 bg-surface p-3"
                >
                  <Avatar name={request.user.displayName} color={request.user.color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-meta font-semibold">{request.user.displayName}</p>
                    <p className="truncate text-caption text-muted">
                      @{request.user.username} · sent {formatRelative(request.createdAt)}
                    </p>
                  </div>
                  <Badge tone="neutral">
                    <Clock className="size-3" aria-hidden="true" /> Pending
                  </Badge>
                  <Button
                    variant="quiet"
                    size="sm"
                    loading={busyId === request.id}
                    loadingLabel="Cancelling…"
                    onClick={() => void respondRequest(request.id, 'cancel')}
                  >
                    Cancel
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="friends-list-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="friends-list-heading" className="text-section font-semibold">
              Your friends
            </h2>
            <p className="text-caption text-muted">
              {overview.friends.filter((friend) => friend.online).length} online ·{' '}
              {overview.friends.length} total
            </p>
          </div>

          {overview.friends.length === 0 ? (
            <div className="mt-3 rounded-md border border-line/35 bg-surface">
              <EmptyState
                icon={<UsersRound className="size-5" aria-hidden="true" />}
                title="No friends yet"
                description="Search for someone above and send a friend request. Once they accept, your private chat unlocks."
              />
            </div>
          ) : (
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {overview.friends.map((friend) => (
                <li
                  key={friend.id}
                  className="flex flex-wrap items-start gap-3 rounded-md border border-line/35 bg-surface p-4"
                >
                  <div className="relative shrink-0">
                    <Avatar name={friend.displayName} color={friend.color} size="md" />
                    <span
                      className={cn(
                        'absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-surface',
                        friend.online ? 'bg-success' : 'bg-muted',
                      )}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/u/${encodeURIComponent(friend.username)}`}
                      className="block truncate text-meta font-semibold hover:text-accent"
                    >
                      {friend.displayName}
                    </Link>
                    <p className="truncate text-caption text-muted">@{friend.username}</p>
                    <p
                      className={cn(
                        'mt-1 inline-flex items-center gap-1.5 text-caption',
                        friend.online ? 'text-success' : 'text-muted',
                      )}
                      suppressHydrationWarning
                    >
                      <span
                        className={cn(
                          'size-1.5 rounded-full',
                          friend.online ? 'bg-success' : 'bg-muted',
                        )}
                        aria-hidden="true"
                      />
                      {friend.online
                        ? 'Online'
                        : friend.lastSeenAt
                          ? `Offline · last seen ${formatRelative(friend.lastSeenAt)}`
                          : 'Offline'}
                    </p>
                  </div>
                  <div className="flex w-full items-center justify-end gap-2 sm:w-auto sm:flex-col sm:items-end">
                    <Link
                      href={friend.conversationId ? `/messages/${friend.conversationId}` : '/messages'}
                      className={buttonClass('primary', 'sm')}
                    >
                      <MessageCircle className="size-3.5" aria-hidden="true" /> Message
                    </Link>
                    <Button
                      variant="quiet"
                      size="sm"
                      className="text-muted hover:text-danger"
                      onClick={() => setRemoveTarget(friend)}
                    >
                      <UserMinus className="size-3.5" aria-hidden="true" /> Remove
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={() => void confirmRemove()}
        title={removeTarget ? `Remove ${removeTarget.displayName}?` : 'Remove friend?'}
        description="They will no longer appear in your friends list, and both of you will lose access to your direct chat until you become friends again."
        confirmLabel="Remove friend"
        loading={removing}
      />
    </div>
  );
}
