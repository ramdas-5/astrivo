'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, UserPlus, Users, X } from 'lucide-react';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Avatar } from '@/components/ui/avatar';
import { useToast } from '@/components/ui/toast';

interface UserSearchResult {
  id: string;
  username: string;
  displayName: string;
  color: string;
}

export function CreateConversationForm() {
  const router = useRouter();
  const toast = useToast();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserSearchResult[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<UserSearchResult[]>([]);
  const [groupTitle, setGroupTitle] = useState('');
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState(false);

  const handleSearch = async (val: string) => {
    setQuery(val);
    if (!val.trim()) {
      setResults([]);
      return;
    }
    setSearching(true);
    try {
      const data = await apiFetch<UserSearchResult[]>(`/api/v1/users?q=${encodeURIComponent(val)}`);
      setResults(data);
    } catch {
      // ignore search network error
    } finally {
      setSearching(false);
    }
  };

  const addUser = (user: UserSearchResult) => {
    if (!selectedUsers.some((u) => u.id === user.id)) {
      setSelectedUsers([...selectedUsers, user]);
    }
    setQuery('');
    setResults([]);
  };

  const removeUser = (id: string) => {
    setSelectedUsers(selectedUsers.filter((u) => u.id !== id));
  };

  const handleCreate = async () => {
    if (selectedUsers.length === 0) {
      toast.error('Please select at least one recipient.');
      return;
    }

    setCreating(true);
    try {
      let body: Record<string, unknown>;
      if (selectedUsers.length === 1) {
        body = { recipientId: selectedUsers[0]!.id };
      } else {
        body = {
          recipientIds: selectedUsers.map((u) => u.id),
          title: groupTitle.trim() || undefined,
        };
      }

      const res = await apiFetch<{ id: string }>('/api/v1/conversations', {
        method: 'POST',
        body: JSON.stringify(body),
      });

      router.push(`/messages/${res.id}`);
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
      setCreating(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div className="flex flex-col gap-4">
        {selectedUsers.length > 1 ? (
          <Field
            label="Group Title (Optional)"
            value={groupTitle}
            onChange={(e) => setGroupTitle(e.target.value)}
            placeholder="e.g. Study Sprint Group"
          />
        ) : null}

        <div>
          <label className="text-meta font-medium text-ink block mb-2">Recipients</label>
          <div className="flex flex-wrap items-center gap-1.5 rounded-sm border border-line/40 bg-canvas/60 p-2 min-h-12">
            {selectedUsers.map((user) => (
              <span
                key={user.id}
                className="flex items-center gap-1.5 rounded-xs bg-raised border border-line/30 px-2.5 py-1 text-meta text-ink"
              >
                <Avatar name={user.displayName} color={user.color} size="sm" />
                <span>{user.displayName}</span>
                <button
                  type="button"
                  onClick={() => removeUser(user.id)}
                  className="text-muted hover:text-ink ml-1"
                  aria-label={`Remove ${user.displayName}`}
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </span>
            ))}

            <input
              type="text"
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder={selectedUsers.length === 0 ? 'Type a username or display name…' : 'Add another user…'}
              className="flex-1 bg-transparent px-2 py-1 text-meta text-ink placeholder:text-muted focus:outline-none min-w-40"
            />
          </div>
        </div>

        {results.length > 0 ? (
          <div className="rounded-sm border border-line/30 bg-canvas/90 divide-y divide-line/20 shadow-overlay max-h-48 overflow-y-auto">
            {results.map((user) => (
              <button
                key={user.id}
                type="button"
                onClick={() => addUser(user)}
                className="w-full flex items-center justify-between p-3 text-left hover:bg-hover transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={user.displayName} color={user.color} size="sm" />
                  <div>
                    <p className="text-meta font-medium text-ink">{user.displayName}</p>
                    <p className="text-caption text-muted">@{user.username}</p>
                  </div>
                </div>
                <UserPlus className="size-4 text-accent" aria-hidden="true" />
              </button>
            ))}
          </div>
        ) : query && !searching ? (
          <p className="text-caption text-muted px-1">No members found matching &quot;{query}&quot;.</p>
        ) : null}
      </div>

      <div className="flex justify-end pt-3 border-t border-line/25">
        <Button
          variant="primary"
          size="md"
          disabled={selectedUsers.length === 0}
          loading={creating}
          onClick={handleCreate}
        >
          {selectedUsers.length > 1 ? 'Create Group Conversation' : 'Start Direct Message'}
        </Button>
      </div>
    </div>
  );
}
