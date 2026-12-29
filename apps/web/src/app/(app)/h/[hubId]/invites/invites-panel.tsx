'use client';

import { useState } from 'react';
import { Copy, Plus, Trash2, Check, UserPlus } from 'lucide-react';
import type { InviteDto } from '@astrivo/contracts';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/field';
import { Badge } from '@/components/ui/badge';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import { formatDate } from '@/lib/utils';

export function InvitesPanel({
  hubId,
  initialInvites,
}: {
  hubId: string;
  initialInvites: InviteDto[];
}) {
  const toast = useToast();
  const [now] = useState(() => Date.now());
  const [invites, setInvites] = useState(initialInvites);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [maxUses, setMaxUses] = useState('10');
  const [expiresInDays, setExpiresInDays] = useState('7');
  const [creating, setCreating] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [createdCode, setCreatedCode] = useState<string | null>(null);

  const handleCreate = async () => {
    setCreating(true);
    try {
      const res = await apiFetch<{ invite: InviteDto; code: string }>(
        `/api/v1/hubs/${hubId}/invites`,
        {
          method: 'POST',
          body: JSON.stringify({
            maxUses: Number(maxUses),
            expiresInDays: Number(expiresInDays),
          }),
        },
      );

      setInvites([res.invite, ...invites]);
      setCreatedCode(res.code);
      toast.success('Invitation link created!');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (inviteId: string) => {
    setRevokingId(inviteId);
    try {
      await apiFetch(`/api/v1/hubs/${hubId}/invites/${inviteId}`, { method: 'DELETE' });
      setInvites((prev) =>
        prev.map((i) => (i.id === inviteId ? { ...i, revokedAt: new Date().toISOString() } : i)),
      );
      toast.success('Invitation link revoked.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRevokingId(null);
    }
  };

  const copyLink = (code: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const url = `${origin}/invite/${code}`;
    navigator.clipboard.writeText(url);
    toast.success('Invitation link copied to clipboard.');
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-end">
        <Button variant="primary" size="md" onClick={() => setDialogOpen(true)}>
          <Plus className="size-4" aria-hidden="true" />
          Create New Invite Link
        </Button>
      </div>

      {invites.length === 0 ? (
        <EmptyState
          title="No invitations yet"
          description="Create your first invitation link to share this Hub with friends, colleagues, or your community."
          icon={<UserPlus className="size-6 text-accent" aria-hidden="true" />}
        />
      ) : (
        <div className="flex flex-col gap-3">
          {invites.map((invite) => {
            const isRevoked = Boolean(invite.revokedAt);
            const isExpired = new Date(invite.expiresAt).getTime() <= now;
            const isExhausted = invite.usedCount >= invite.maxUses;
            const isInactive = isRevoked || isExpired || isExhausted;

            return (
              <div
                key={invite.id}
                className="flex flex-col gap-2 rounded-md border border-line/35 bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-meta font-semibold text-ink">
                      {invite.id.slice(0, 8)}…
                    </span>
                    {isRevoked ? (
                      <Badge tone="danger">Revoked</Badge>
                    ) : isExpired ? (
                      <Badge tone="warning">Expired</Badge>
                    ) : isExhausted ? (
                      <Badge tone="neutral">Exhausted</Badge>
                    ) : (
                      <Badge tone="success">Active</Badge>
                    )}
                  </div>
                  <p className="text-caption text-muted">
                    Created by {invite.createdByName} · {invite.usedCount} of {invite.maxUses} uses · Expires{' '}
                    {formatDate(invite.expiresAt)}
                  </p>
                </div>

                {!isInactive ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="destructive"
                      size="sm"
                      loading={revokingId === invite.id}
                      onClick={() => handleRevoke(invite.id)}
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                      Revoke
                    </Button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setCreatedCode(null);
        }}
        title="Create Hub Invitation"
        description="Configure usage limits and duration for your invitation link."
      >
        {createdCode ? (
          <div className="flex flex-col gap-4 py-2">
            <div className="rounded-sm border border-success/30 bg-success/10 p-3 text-meta text-ink">
              <p className="font-semibold text-success mb-1">Invitation Created!</p>
              <p className="text-caption text-muted mb-3">
                Copy this link now. The raw code is never shown again for security reasons.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={
                    typeof window !== 'undefined'
                      ? `${window.location.origin}/invite/${createdCode}`
                      : createdCode
                  }
                  className="flex-1 rounded-xs border border-line/40 bg-surface px-2.5 py-1.5 font-mono text-caption text-ink"
                />
                <Button variant="secondary" size="sm" onClick={() => copyLink(createdCode)}>
                  <Copy className="size-4" aria-hidden="true" />
                  Copy
                </Button>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  setDialogOpen(false);
                  setCreatedCode(null);
                }}
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 py-2">
            <SelectField
              label="Maximum Number of Uses"
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              options={[
                { value: '1', label: '1 use (Single use)' },
                { value: '5', label: '5 uses' },
                { value: '10', label: '10 uses (Standard)' },
                { value: '25', label: '25 uses' },
                { value: '100', label: '100 uses' },
              ]}
            />

            <SelectField
              label="Link Expiration"
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
              options={[
                { value: '1', label: '1 day' },
                { value: '7', label: '7 days (1 week)' },
                { value: '30', label: '30 days (1 month)' },
              ]}
            />

            <div className="flex justify-end gap-2 pt-3 border-t border-line/30">
              <Button variant="quiet" size="md" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button variant="primary" size="md" loading={creating} onClick={handleCreate}>
                Generate Link
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
