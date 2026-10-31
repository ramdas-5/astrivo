'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Search, Hash, MessageSquare, User, Loader2 } from 'lucide-react';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';

interface SearchResultPayload {
  rooms: Array<{ id: string; name: string; kind: string; hubId: string; hubName: string }>;
  messages: Array<{
    id: string;
    body: string;
    createdAt: string;
    roomId: string;
    roomName: string;
    hubId: string;
    hubName: string;
    author: { id: string; displayName: string; color: string };
  }>;
  people: Array<{ id: string; displayName: string; username: string; color: string }>;
}

export function SearchView({
  initialQuery,
  initialHubId,
}: {
  initialQuery: string;
  initialHubId: string | null;
}) {
  const toast = useToast();
  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResultPayload | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim().length < 2) {
      toast.show('Please enter at least 2 characters to search.', 'info');
      return;
    }

    setLoading(true);
    try {
      const url = `/api/v1/search?q=${encodeURIComponent(query)}${
        initialHubId ? `&hubId=${encodeURIComponent(initialHubId)}` : ''
      }`;
      const data = await apiFetch<SearchResultPayload>(url);
      setResults(data);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search keywords, rooms, or usernames…"
            className="w-full rounded-sm border border-line/40 bg-surface pl-9 pr-4 py-2.5 text-meta text-ink placeholder:text-muted focus:border-focus focus:outline-none shadow-pressed"
          />
        </div>
        <Button variant="primary" size="md" type="submit" loading={loading}>
          Search
        </Button>
      </form>

      {results ? (
        <div className="flex flex-col gap-6">
          {/* People Results */}
          {results.people.length > 0 ? (
            <div className="flex flex-col gap-3">
              <h2 className="text-body-strong font-semibold text-ink flex items-center gap-2">
                <User className="size-4 text-accent" aria-hidden="true" />
                People ({results.people.length})
              </h2>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {results.people.map((person) => (
                  <Link
                    key={person.id}
                    href={`/u/${person.username}`}
                    className="flex items-center gap-3 rounded-sm border border-line/30 bg-surface p-3 hover:bg-hover transition-colors"
                  >
                    <Avatar name={person.displayName} color={person.color} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-meta font-medium text-ink">{person.displayName}</p>
                      <p className="truncate text-caption text-muted">@{person.username}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          {/* Rooms Results */}
          {results.rooms.length > 0 ? (
            <div className="flex flex-col gap-3">
              <h2 className="text-body-strong font-semibold text-ink flex items-center gap-2">
                <Hash className="size-4 text-accent" aria-hidden="true" />
                Rooms ({results.rooms.length})
              </h2>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {results.rooms.map((room) => (
                  <Link
                    key={room.id}
                    href={`/h/${room.hubId}/r/${room.id}`}
                    className="flex items-center justify-between gap-3 rounded-sm border border-line/30 bg-surface p-3 hover:bg-hover transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-meta font-medium text-ink">#{room.name}</p>
                      <p className="truncate text-caption text-muted">{room.hubName}</p>
                    </div>
                    <Badge tone="neutral">{room.kind}</Badge>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          {/* Messages Results */}
          {results.messages.length > 0 ? (
            <div className="flex flex-col gap-3">
              <h2 className="text-body-strong font-semibold text-ink flex items-center gap-2">
                <MessageSquare className="size-4 text-accent" aria-hidden="true" />
                Messages ({results.messages.length})
              </h2>
              <div className="flex flex-col gap-2">
                {results.messages.map((msg) => (
                  <Link
                    key={msg.id}
                    href={`/h/${msg.hubId}/r/${msg.roomId}`}
                    className="flex flex-col gap-1 rounded-sm border border-line/30 bg-surface p-3.5 hover:bg-hover transition-colors shadow-raised"
                  >
                    <div className="flex items-center justify-between text-caption text-muted">
                      <span className="font-medium text-ink-secondary">
                        {msg.author.displayName} in #{msg.roomName} ({msg.hubName})
                      </span>
                      <span>{new Date(msg.createdAt).toLocaleDateString()}</span>
                    </div>
                    <p className="text-body text-ink line-clamp-2">{msg.body}</p>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          {results.people.length === 0 &&
          results.rooms.length === 0 &&
          results.messages.length === 0 ? (
            <div className="rounded-md border border-line/20 bg-surface/40 p-8 text-center text-meta text-muted">
              No messages, rooms, or members match your search in rooms you can access.
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
