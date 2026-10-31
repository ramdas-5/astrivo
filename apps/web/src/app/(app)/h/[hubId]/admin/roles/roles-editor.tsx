'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck, Plus, Trash2, Edit3, Shield } from 'lucide-react';
import type { RoleWithPermissions } from '@astrivo/core';
import { PERMISSIONS, type Permission } from '@astrivo/permissions';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Badge } from '@/components/ui/badge';
import { Dialog, ConfirmDialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';

export function RolesEditor({
  hubId,
  initialRoles,
}: {
  hubId: string;
  initialRoles: RoleWithPermissions[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [roles, setRoles] = useState(initialRoles);

  // Edit / Create Dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleWithPermissions | null>(null);
  const [name, setName] = useState('');
  const [priority, setPriority] = useState('10');
  const [permissions, setPermissions] = useState<Set<Permission>>(new Set());
  const [saving, setSaving] = useState(false);

  // Delete Dialog
  const [deleteRoleId, setDeleteRoleId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditingRole(null);
    setName('');
    setPriority('10');
    setPermissions(new Set(['room.view', 'message.read', 'message.send', 'message.react']));
    setDialogOpen(true);
  };

  const openEdit = (role: RoleWithPermissions) => {
    setEditingRole(role);
    setName(role.name);
    setPriority(String(role.priority));
    setPermissions(new Set(role.permissions as Permission[]));
    setDialogOpen(true);
  };

  const togglePermission = (perm: Permission) => {
    setPermissions((prev) => {
      const next = new Set(prev);
      if (next.has(perm)) next.delete(perm);
      else next.add(perm);
      return next;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSaving(true);
    try {
      if (editingRole) {
        await apiFetch(`/api/v1/hubs/${hubId}/roles/${editingRole.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: name.trim(),
            priority: Number(priority),
            permissions: [...permissions],
          }),
        });
        toast.success(`Role "${name}" updated.`);
      } else {
        await apiFetch(`/api/v1/hubs/${hubId}/roles`, {
          method: 'POST',
          body: JSON.stringify({
            name: name.trim(),
            priority: Number(priority),
            permissions: [...permissions],
          }),
        });
        toast.success(`Role "${name}" created.`);
      }

      setDialogOpen(false);
      window.location.reload();
    } catch (err) {
      toast.error(errorMessage(err));
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteRoleId) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/v1/hubs/${hubId}/roles/${deleteRoleId}`, { method: 'DELETE' });
      toast.success('Role deleted.');
      setDeleteRoleId(null);
      window.location.reload();
    } catch (err) {
      toast.error(errorMessage(err));
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <p className="text-meta text-muted">
          Hierarchy is determined by priority (higher numbers outrank lower numbers).
        </p>
        <Button variant="primary" size="md" onClick={openCreate}>
          <Plus className="size-4" aria-hidden="true" />
          Create Role
        </Button>
      </div>

      <div className="flex flex-col gap-3">
        {roles.map((role) => (
          <div
            key={role.id}
            className="flex items-center justify-between gap-4 rounded-md border border-line/30 bg-surface p-4 shadow-raised"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="grid size-9 shrink-0 place-items-center rounded-xs bg-raised text-accent">
                <ShieldCheck className="size-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-meta font-semibold text-ink">{role.name}</p>
                  <Badge tone={role.isSystem ? 'neutral' : 'accent'}>
                    Priority {role.priority}
                  </Badge>
                  {role.isSystem ? <Badge tone="warning">System</Badge> : null}
                </div>
                <p className="truncate text-caption text-muted">
                  {role.permissions.length} permission grant{role.permissions.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Button variant="secondary" size="sm" onClick={() => openEdit(role)}>
                <Edit3 className="size-4" aria-hidden="true" />
                Edit
              </Button>
              {!role.isSystem ? (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setDeleteRoleId(role.id)}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Delete
                </Button>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      {/* Role Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editingRole ? `Edit Role: ${editingRole.name}` : 'Create New Role'}
        description="Select granular permission grants for this role. Deny by default applies."
        size="lg"
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4 py-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="Role Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={40}
              placeholder="e.g. Community Guide, Event Host"
            />
            <Field
              label="Priority Level"
              type="number"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              required
              min={1}
              max={999}
              hint="Higher priority outranks lower priority roles."
            />
          </div>

          <div className="flex flex-col gap-2 border-t border-line/20 pt-3">
            <p className="text-meta font-semibold text-ink">Permission Grants</p>
            <div className="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto sm:grid-cols-2 border border-line/25 rounded-sm p-3 bg-canvas/40">
              {PERMISSIONS.map((perm) => (
                <label
                  key={perm}
                  className="flex items-center gap-2.5 p-1 text-meta text-ink-secondary hover:text-ink cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={permissions.has(perm)}
                    onChange={() => togglePermission(perm)}
                    className="size-4 rounded accent-accent"
                  />
                  <span className="font-mono text-caption">{perm}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-line/25">
            <Button variant="quiet" size="md" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="md" type="submit" loading={saving}>
              {editingRole ? 'Save Role Changes' : 'Create Role'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteRoleId)}
        onClose={() => setDeleteRoleId(null)}
        onConfirm={handleDelete}
        title="Delete Role?"
        description="Members assigned this role will lose its permissions immediately."
        confirmLabel="Delete Role"
        tone="destructive"
        loading={deleting}
      />
    </div>
  );
}
