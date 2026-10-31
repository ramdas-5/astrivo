'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { MessageCircle, Shield, UserCog, UserX, Clock, Crown } from 'lucide-react';
import type { MemberDto } from '@astrivo/contracts';
import type { Permission } from '@astrivo/permissions';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { DropdownMenu, MenuItem, MenuSeparator } from '@/components/ui/menu';
import { Field, SelectField } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';

interface RoleOption {
  id: string;
  name: string;
  priority: number;
  permissions: Permission[];
}

type ActiveDialog = 'roles' | 'timeout' | 'kick' | 'ban' | 'transfer' | null;

export function MemberActions({
  hubId,
  member,
  roles,
  canManageMembers,
  canManageRoles,
  isOwnerViewer,
  dmEnabled,
}: {
  hubId: string;
  member: MemberDto;
  roles: RoleOption[];
  canManageMembers: boolean;
  canManageRoles: boolean;
  isOwnerViewer: boolean;
  dmEnabled: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [dialog, setDialog] = useState<ActiveDialog>(null);
  const [loading, setLoading] = useState(false);
  const [selectedRoles, setSelectedRoles] = useState<string[]>(
    member.roleId ? [member.roleId] : [],
  );
  const [reason, setReason] = useState('');
  const [duration, setDuration] = useState('24');

  if (member.isOwner || member.userId === undefined) {
    return <span className="text-caption text-muted">Owner</span>;
  }

  const hasActions = canManageMembers || canManageRoles || isOwnerViewer || dmEnabled;
  if (!hasActions) return null;

  async function run(path: string, body?: unknown, success = 'Done.') {
    setLoading(true);
    try {
      await apiFetch(`/hubs/${hubId}${path}`, {
        method: 'POST',
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      toast.success(success);
      setDialog(null);
      setReason('');
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <DropdownMenu label={`Actions for ${member.displayName}`}>
        {(close) => (
          <>
            {dmEnabled ? (
              <MenuItem
                onClick={() => {
                  close();
                  router.push(`/messages/new?user=${member.userId}`);
                }}
              >
                <MessageCircle className="size-4" aria-hidden="true" /> Message
              </MenuItem>
            ) : null}
            {canManageRoles ? (
              <MenuItem
                onClick={() => {
                  close();
                  setSelectedRoles(member.roleId ? [member.roleId] : []);
                  setDialog('roles');
                }}
              >
                <UserCog className="size-4" aria-hidden="true" /> Manage roles
              </MenuItem>
            ) : null}
            {canManageMembers ? (
              <>
                <MenuItem
                  onClick={() => {
                    close();
                    setDialog('timeout');
                  }}
                >
                  <Clock className="size-4" aria-hidden="true" /> Timeout
                </MenuItem>
                <MenuItem
                  danger
                  onClick={() => {
                    close();
                    setDialog('kick');
                  }}
                >
                  <UserX className="size-4" aria-hidden="true" /> Kick
                </MenuItem>
                <MenuItem
                  danger
                  onClick={() => {
                    close();
                    setDialog('ban');
                  }}
                >
                  <Shield className="size-4" aria-hidden="true" /> Ban
                </MenuItem>
              </>
            ) : null}
            {isOwnerViewer ? (
              <>
                <MenuSeparator />
                <MenuItem
                  danger
                  onClick={() => {
                    close();
                    setDialog('transfer');
                  }}
                >
                  <Crown className="size-4" aria-hidden="true" /> Transfer ownership
                </MenuItem>
              </>
            ) : null}
            <MenuSeparator />
            <MenuItem
              onClick={() => {
                close();
                router.push(`/u/${member.username}`);
              }}
            >
              View profile
            </MenuItem>
          </>
        )}
      </DropdownMenu>

      <Dialog
        open={dialog === 'roles'}
        onClose={() => setDialog(null)}
        title={`Roles for ${member.displayName}`}
        description="Roles combine with a union of capabilities. A member can hold more than one."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)} disabled={loading}>
              Cancel
            </Button>
            <Button
              loading={loading}
              disabled={selectedRoles.length === 0}
              onClick={() =>
                void run(
                  `/members/${member.userId}/roles`,
                  { roleIds: selectedRoles },
                  'Roles updated.',
                )
              }
            >
              Save roles
            </Button>
          </>
        }
      >
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">Select roles</legend>
          {roles.map((role) => (
            <label
              key={role.id}
              className="flex items-start gap-3 rounded-sm border border-line/35 bg-canvas px-3 py-2"
            >
              <input
                type="checkbox"
                checked={selectedRoles.includes(role.id)}
                onChange={(event) =>
                  setSelectedRoles((current) =>
                    event.target.checked
                      ? [...current, role.id]
                      : current.filter((id) => id !== role.id),
                  )
                }
                className="mt-1 size-4 accent-[var(--ast-accent)]"
              />
              <span>
                <span className="flex items-center gap-2 text-meta">
                  {role.name}
                  <span className="text-caption text-muted">priority {role.priority}</span>
                </span>
                <span className="mt-0.5 block text-caption text-muted">
                  {role.permissions.length} capabilities
                </span>
              </span>
            </label>
          ))}
        </fieldset>
        {selectedRoles.length === 0 ? (
          <p className="mt-2 text-caption text-danger">Choose at least one role.</p>
        ) : null}
      </Dialog>

      <Dialog
        open={dialog === 'timeout'}
        onClose={() => setDialog(null)}
        title={`Timeout ${member.displayName}`}
        description="Timeouts keep membership but block messages and media until they expire."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)} disabled={loading}>
              Cancel
            </Button>
            <Button
              loading={loading}
              onClick={() =>
                void run(
                  `/members/${member.userId}/timeout`,
                  { durationHours: Number(duration), reason: reason.trim() || undefined },
                  'Member timed out.',
                )
              }
            >
              Apply timeout
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <SelectField
            id={`timeout-${member.userId}`}
            label="Duration"
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
          >
            <option value="1">1 hour</option>
            <option value="6">6 hours</option>
            <option value="24">24 hours</option>
            <option value="72">3 days</option>
            <option value="168">7 days</option>
          </SelectField>
          <Field
            id={`timeout-reason-${member.userId}`}
            label="Reason"
            value={reason}
            maxLength={500}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Optional; recorded in the audit log"
          />
        </div>
      </Dialog>

      <ConfirmDialog
        open={dialog === 'kick'}
        onClose={() => setDialog(null)}
        onConfirm={() =>
          void run(`/members/${member.userId}/kick`, { reason: reason.trim() || undefined }, 'Member kicked.')
        }
        title={`Kick ${member.displayName}?`}
        description="They lose membership immediately and are removed from voice. They can rejoin with a valid invite."
        confirmLabel="Kick member"
        loading={loading}
      />

      <ConfirmDialog
        open={dialog === 'ban'}
        onClose={() => setDialog(null)}
        onConfirm={() =>
          void run(`/members/${member.userId}/ban`, { reason: reason.trim() || undefined }, 'Member banned.')
        }
        title={`Ban ${member.displayName}?`}
        description="They lose membership, are removed from voice, and cannot rejoin until unbanned."
        confirmLabel="Ban member"
        loading={loading}
      />

      <ConfirmDialog
        open={dialog === 'transfer'}
        onClose={() => setDialog(null)}
        onConfirm={() =>
          void run(`/ownership`, { userId: member.userId }, 'Ownership transferred.')
        }
        title={`Make ${member.displayName} the Owner?`}
        description="You will lose Owner capabilities immediately. This cannot be undone by you alone."
        confirmLabel="Transfer ownership"
        loading={loading}
      />
    </>
  );
}
