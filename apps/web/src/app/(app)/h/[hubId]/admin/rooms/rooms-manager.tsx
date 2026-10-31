'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Hash, Volume2, Trash2, FolderPlus } from 'lucide-react';
import type { CategoryDto } from '@astrivo/contracts';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Field, SelectField, TextAreaField } from '@/components/ui/field';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';

export function RoomsManager({
  hubId,
  initialCategories,
}: {
  hubId: string;
  initialCategories: CategoryDto[];
}) {
  const router = useRouter();
  const toast = useToast();

  const [categories, setCategories] = useState(initialCategories);

  // Category creation dialog
  const [catDialogOpen, setCatDialogOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);

  // Room creation dialog
  const [roomDialogOpen, setRoomDialogOpen] = useState(false);
  const [roomName, setRoomName] = useState('');
  const [roomKind, setRoomKind] = useState<'text' | 'voice'>('text');
  const [roomTopic, setRoomTopic] = useState('');
  const [selectedCatId, setSelectedCatId] = useState<string>(categories[0]?.id ?? '');
  const [creatingRoom, setCreatingRoom] = useState(false);

  // Room deletion dialog
  const [deleteRoomId, setDeleteRoomId] = useState<string | null>(null);
  const [deletingRoom, setDeletingRoom] = useState(false);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;

    setCreatingCat(true);
    try {
      const res = await apiFetch<CategoryDto>(`/api/v1/hubs/${hubId}/categories`, {
        method: 'POST',
        body: JSON.stringify({ name: catName.trim() }),
      });

      setCategories([...categories, { ...res, rooms: [] }]);
      setCatName('');
      setCatDialogOpen(false);
      toast.success(`Category "${res.name}" created.`);
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCreatingCat(false);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomName.trim()) return;

    setCreatingRoom(true);
    try {
      await apiFetch(`/api/v1/hubs/${hubId}/rooms`, {
        method: 'POST',
        body: JSON.stringify({
          name: roomName.trim().toLowerCase().replace(/\s+/g, '-'),
          kind: roomKind,
          categoryId: selectedCatId || undefined,
          topic: roomTopic.trim() || undefined,
        }),
      });

      toast.success(`Room "${roomName}" created.`);
      setRoomName('');
      setRoomTopic('');
      setRoomDialogOpen(false);
      router.refresh();
      // reload categories via refresh
      window.location.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleDeleteRoom = async () => {
    if (!deleteRoomId) return;

    setDeletingRoom(true);
    try {
      await apiFetch(`/api/v1/rooms/${deleteRoomId}`, { method: 'DELETE' });
      toast.success('Room deleted.');
      setDeleteRoomId(null);
      window.location.reload();
    } catch (err) {
      toast.error(errorMessage(err));
      setDeletingRoom(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-meta text-muted">Manage categories and channels.</p>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="md" onClick={() => setCatDialogOpen(true)}>
            <FolderPlus className="size-4" aria-hidden="true" />
            Add Category
          </Button>
          <Button variant="primary" size="md" onClick={() => setRoomDialogOpen(true)}>
            <Plus className="size-4" aria-hidden="true" />
            Create Room
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-6">
        {categories.map((cat) => (
          <div key={cat.id} className="rounded-md border border-line/30 bg-surface/50 p-4 shadow-raised">
            <div className="flex items-center justify-between pb-3 border-b border-line/20">
              <h3 className="text-body-strong font-semibold text-ink uppercase tracking-wide">
                {cat.name}
              </h3>
              <Badge tone="neutral">{cat.rooms.length} rooms</Badge>
            </div>

            <div className="mt-3 flex flex-col gap-2">
              {cat.rooms.length === 0 ? (
                <p className="text-caption text-muted italic py-1">No rooms in this category.</p>
              ) : (
                cat.rooms.map((room) => (
                  <div
                    key={room.id}
                    className="flex items-center justify-between gap-4 rounded-sm border border-line/25 bg-canvas/60 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="grid size-8 place-items-center rounded-xs bg-raised text-accent">
                        {room.kind === 'voice' ? (
                          <Volume2 className="size-4" aria-hidden="true" />
                        ) : (
                          <Hash className="size-4" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-meta font-medium text-ink">#{room.name}</p>
                        {room.topic ? (
                          <p className="truncate text-caption text-muted">{room.topic}</p>
                        ) : null}
                      </div>
                    </div>

                    <Button
                      variant="quiet"
                      size="icon"
                      onClick={() => setDeleteRoomId(room.id)}
                      aria-label={`Delete #${room.name}`}
                    >
                      <Trash2 className="size-4 text-danger" aria-hidden="true" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Category Dialog */}
      <Dialog
        open={catDialogOpen}
        onClose={() => setCatDialogOpen(false)}
        title="Create Category"
        description="Categories group related text and voice rooms together in the sidebar."
      >
        <form onSubmit={handleCreateCategory} className="flex flex-col gap-4 py-2">
          <Field
            label="Category Name"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            required
            maxLength={40}
            placeholder="e.g. Text Channels, Voice Lounges"
          />

          <div className="flex justify-end gap-2 pt-2 border-t border-line/25">
            <Button variant="quiet" size="md" onClick={() => setCatDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="md" type="submit" loading={creatingCat}>
              Create Category
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Room Dialog */}
      <Dialog
        open={roomDialogOpen}
        onClose={() => setRoomDialogOpen(false)}
        title="Create Room"
        description="Add a new persistent text room or real-time voice channel."
      >
        <form onSubmit={handleCreateRoom} className="flex flex-col gap-4 py-2">
          <SelectField
            label="Room Type"
            value={roomKind}
            onChange={(e) => setRoomKind(e.target.value as 'text' | 'voice')}
            options={[
              { value: 'text', label: 'Text Room (Persistent chat, replies, reactions)' },
              { value: 'voice', label: 'Voice Room (Live audio, video grid, screen share)' },
            ]}
          />

          <Field
            label="Room Name"
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            required
            maxLength={40}
            placeholder="e.g. general, help, lounge"
          />

          {categories.length > 0 ? (
            <SelectField
              label="Category"
              value={selectedCatId}
              onChange={(e) => setSelectedCatId(e.target.value)}
              options={categories.map((c) => ({ value: c.id, label: c.name }))}
            />
          ) : null}

          <TextAreaField
            label="Topic / Description (Optional)"
            value={roomTopic}
            onChange={(e) => setRoomTopic(e.target.value)}
            rows={2}
            maxLength={180}
            placeholder="What is this room about?"
          />

          <div className="flex justify-end gap-2 pt-2 border-t border-line/25">
            <Button variant="quiet" size="md" onClick={() => setRoomDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="md" type="submit" loading={creatingRoom}>
              Create Room
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Confirm Room Deletion */}
      <ConfirmDialog
        open={Boolean(deleteRoomId)}
        onClose={() => setDeleteRoomId(null)}
        onConfirm={handleDeleteRoom}
        title="Delete Room?"
        description="Are you sure you want to delete this room? All persistent message history and live sessions in this room will be permanently removed."
        confirmLabel="Delete Room"
        tone="destructive"
        loading={deletingRoom}
      />
    </div>
  );
}
