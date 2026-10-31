'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, AlertTriangle } from 'lucide-react';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/ui/field';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

export function DataPanel() {
  const router = useRouter();
  const toast = useToast();

  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const data = await apiFetch<Record<string, unknown>>('/api/v1/me/export', {
        method: 'POST',
      });

      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `astrivo-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      toast.success('Account data archive exported.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    if (!password) {
      toast.error('Please enter your password to confirm deletion.');
      return;
    }

    setDeleting(true);
    try {
      await apiFetch('/api/v1/me/delete-request', {
        method: 'POST',
        body: JSON.stringify({ password }),
      });
      toast.show('Your account has been deleted.', 'info');
      router.push('/');
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3 rounded-sm border border-line/30 bg-canvas/40 p-4">
        <div className="flex items-start gap-3">
          <Download className="size-5 text-accent mt-0.5 shrink-0" aria-hidden="true" />
          <div className="flex-1">
            <h3 className="text-body-strong font-semibold text-ink">Export Account Data</h3>
            <p className="text-caption text-muted mt-1">
              Download a machine-readable JSON archive containing your profile, memberships, preferences,
              and authored message records.
            </p>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button variant="secondary" size="md" onClick={handleExport} loading={exporting}>
            Export JSON Archive
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-sm border border-danger/40 bg-danger/5 p-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="size-5 text-danger mt-0.5 shrink-0" aria-hidden="true" />
          <div className="flex-1">
            <h3 className="text-body-strong font-semibold text-danger">Permanent Account Deletion</h3>
            <p className="text-caption text-muted mt-1">
              Request immediate deletion of your account. All active sessions are terminated, your public
              profile is removed, and you will be removed from all Hubs and private conversations.
            </p>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button variant="destructive" size="md" onClick={() => setDeleteOpen(true)}>
            Delete My Account
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete Your Astrivo Account?"
        description="This action cannot be undone. To prevent accidental loss, please enter your account password."
        confirmLabel="Permanently Delete"
        tone="destructive"
        loading={deleting}
      >
        <div className="py-2">
          <PasswordField
            label="Current Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            placeholder="Enter password to verify"
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}
