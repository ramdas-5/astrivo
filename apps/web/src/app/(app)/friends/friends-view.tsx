'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MessageSquare, User, Search, UserPlus } from 'lucide-react';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Avatar } from '@/components/ui/avatar';
import { Button, buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';

interface Contact {
  id: string;
  displayName: string;
  username: string;
  color: string;
}

export function FriendsView({ initialContacts }: { initialContacts: Contact[] }) {
  const router = useRouter();
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Contact[]>([]);
  const [searching, setSearching] = useState(false);
  const [openingDm, setOpeningDm] = useState<string | null>(null);

  const handleSearch = async (val: string) => {
    setQuery(val);
    if (!val.trim()) {
      setSearchResults([]);
      return;
    }

    setSearching(true);
    try {
      const data = await apiFetch<Contact[]>(`/api/v1/users?q=${encodeURIComponent(val)}`);
      setSearchResults(data);
    } catch {
      // ignore
    } finally {
      setSearching(false);
    }
  };

  const handleStartDm = async (userId: string) => {
    setOpeningDm(userId);
    try {
      const res = await apiFetch<{ id: string }>('/api/v1/conversations', {
        method: 'POST',
        body: JSON.stringify({ recipientId: userId }),
      });
      router.push(`/messages/${res.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setOpeningDm(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted" aria-hidden="true" />
        <input
          type="text"
          value={query}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder="Search for members across your Hubs by username or name…"
          className="w-full rounded-sm border border-line/40 bg-surface pl-9 pr-4 py-2.5 text-meta text-ink placeholder:text-muted focus:border-focus focus:outline-none shadow-pressed"
        />
      </div>

      {query ? (
        <div className="flex flex-col gap-2">
          <p className="text-caption font-semibold uppercase tracking-wider text-muted">Search Results</p>
          {searchResults.length === 0 && !searching ? (
            <p className="text-meta text-muted italic">No members found.</p>
          ) : (
            searchResults.map((contact) => (
              <div
                key={contact.id}
                className="flex items-center justify-between gap-4 rounded-md border border-line/30 bg-surface p-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={contact.displayName} color={contact.color} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-meta font-medium text-ink">{contact.displayName}</p>
                    <p className="truncate text-caption text-muted">@{contact.username}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link href={`/u/${contact.username}`} className={buttonClass('quiet', 'sm')}>
                    Profile
                  </Link>
                  <Button
                    variant="primary"
                    size="sm"
                    loading={openingDm === contact.id}
                    onClick={() => handleStartDm(contact.id)}
                  >
                    <MessageSquare className="size-4" aria-hidden="true" />
                    Message
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {!query && (
        <div className="flex flex-col gap-3">
          <p className="text-caption font-semibold uppercase tracking-wider text-muted">
            Recent Contacts ({initialContacts.length})
          </p>
          {initialContacts.length === 0 ? (
            <EmptyState
              title="No contacts yet"
              description="Members you have exchanged direct messages with will appear here for fast access."
              icon={<User className="size-6 text-accent" aria-hidden="true" />}
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {initialContacts.map((contact) => (
                <div
                  key={contact.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-line/30 bg-surface p-4 shadow-raised"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={contact.displayName} color={contact.color} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-meta font-semibold text-ink">{contact.displayName}</p>
                      <p className="truncate text-caption text-muted">@{contact.username}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Link
                      href={`/u/${contact.username}`}
                      className="grid size-9 place-items-center rounded-sm text-ink-secondary hover:bg-hover hover:text-ink"
                      aria-label="View profile"
                    >
                      <User className="size-4" aria-hidden="true" />
                    </Link>
                    <Button
                      variant="primary"
                      size="icon"
                      loading={openingDm === contact.id}
                      onClick={() => handleStartDm(contact.id)}
                      aria-label="Message"
                    >
                      <MessageSquare className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
