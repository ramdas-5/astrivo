'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Field, SelectField, TextAreaField } from '@/components/ui/field';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

export function AppearanceForm({
  hubId,
  initialName,
  initialSlug,
  initialDescription,
  initialVisibility,
  isOwner,
}: {
  hubId: string;
  initialName: string;
  initialSlug: string;
  initialDescription: string;
  initialVisibility: 'private' | 'public';
  isOwner: boolean;
}) {
  const router = useRouter();
  const toast = useToast();

  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [visibility, setVisibility] = useState(initialVisibility);
  const [saving, setSaving] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmName, setConfirmName] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch(`/api/v1/hubs/${hubId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          visibility,
        }),
      });
      toast.success('Hub settings updated.');
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteHub = async () => {
    if (confirmName.trim() !== initialName) {
      toast.error('The confirmation name does not match.');
      return;
    }

    setDeleting(true);
    try {
      await apiFetch(`/api/v1/hubs/${hubId}`, {
        method: 'DELETE',
        body: JSON.stringify({ confirmName }),
      });
      toast.show('Hub deleted successfully.', 'info');
      router.push('/home');
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <form onSubmit={handleSave} className="flex flex-col gap-5">
        <Field
          label="Hub Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={60}
        />

        <div className="flex flex-col gap-1">
          <label className="text-meta font-medium text-ink">Hub URL Slug</label>
          <div className="flex items-center gap-1 text-meta text-muted font-mono rounded-sm border border-line/30 bg-canvas/60 px-3 py-2">
            <span>astrivo.local/h/</span>
            <span className="text-ink">{initialSlug}</span>
          </div>
          <p className="text-caption text-muted">Hub slugs are canonical and immutable after creation.</p>
        </div>

        <TextAreaField
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          maxLength={240}
          hint="Summarize your community's purpose and topics."
        />

        <SelectField
          label="Hub Visibility"
          value={visibility}
          onChange={(e) => setVisibility(e.target.value as 'private' | 'public')}
          options={[
            { value: 'private', label: 'Private — Access only by direct invitation' },
            { value: 'public', label: 'Public — Appears in the public Hub directory' },
          ]}
        />

        <div className="flex justify-start pt-2">
          <Button variant="primary" size="md" type="submit" loading={saving}>
            Save Changes
          </Button>
        </div>
      </form>

      {isOwner ? (
        <div className="border-t border-danger/30 pt-6">
          <h3 className="text-body-strong font-semibold text-danger">Delete This Hub</h3>
          <p className="text-caption text-muted mt-1">
            Permanently remove this Hub, all text messages, categories, roles, and invitation links.
            This action cannot be undone.
          </p>
          <div className="mt-3">
            <Button variant="destructive" size="md" onClick={() => setDeleteOpen(true)}>
              Delete Hub
            </Button>
          </div>

          <ConfirmDialog
            open={deleteOpen}
            onClose={() => setDeleteOpen(false)}
            onConfirm={handleDeleteHub}
            title={`Delete "${initialName}"?`}
            description="Type the exact name of the Hub to verify deletion."
            confirmLabel="Delete Hub Permanently"
            tone="destructive"
            loading={deleting}
          >
            <div className="py-2">
              <Field
                label={`Type "${initialName}"`}
                value={confirmName}
                onChange={(e) => setConfirmName(e.target.value)}
                required
                placeholder={initialName}
              />
            </div>
          </ConfirmDialog>
        </div>
      ) : null}
    </div>
  );
}
