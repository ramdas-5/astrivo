'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Laptop, Smartphone, Trash2 } from 'lucide-react';
import type { MeDto } from '@astrivo/contracts';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/field';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';

interface SessionItem {
  id: string;
  userAgent: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  current: boolean;
}

export function PrivacySettingsForm({
  me,
  initialSessions,
}: {
  me: MeDto;
  initialSessions: SessionItem[];
}) {
  const router = useRouter();
  const toast = useToast();

  const [presence, setPresence] = useState(me.preferences.presenceVisibility);
  const [dmPrivacy, setDmPrivacy] = useState(me.preferences.dmPrivacy);
  const [sessions, setSessions] = useState(initialSessions);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      await apiFetch('/api/v1/me', {
        method: 'PATCH',
        body: JSON.stringify({
          preferences: {
            presenceVisibility: presence,
            dmPrivacy: dmPrivacy,
          },
        }),
      });
      toast.success('Privacy settings updated.');
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    setRevokingId(sessionId);
    try {
      await apiFetch(`/api/v1/me/sessions/${sessionId}`, { method: 'DELETE' });
      setSessions((current) => current.filter((s) => s.id !== sessionId));
      toast.success('Session revoked.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <form onSubmit={handleSavePreferences} className="flex flex-col gap-5">
        <SelectField
          label="Default Presence Visibility"
          value={presence}
          onChange={(e) =>
            setPresence(e.target.value as 'online' | 'away' | 'invisible')
          }
          hint="When set to 'Invisible', you can browse and chat without broadcasting an online dot."
          options={[
            { value: 'online', label: 'Online — Visible to members' },
            { value: 'away', label: 'Away — Appear idle' },
            { value: 'invisible', label: 'Invisible — Offline to other members' },
          ]}
        />

        <SelectField
          label="Direct Message Privacy"
          value={dmPrivacy}
          onChange={(e) =>
            setDmPrivacy(e.target.value as 'everyone' | 'shared_hubs' | 'nobody')
          }
          hint="Determine who in the universe can initiate new direct conversations with you."
          options={[
            { value: 'everyone', label: 'Everyone — Any registered member' },
            { value: 'shared_hubs', label: 'Shared Hubs Only — Members who share a community' },
            { value: 'nobody', label: 'Nobody — Close all inbound requests' },
          ]}
        />

        <div className="flex justify-end pt-2">
          <Button variant="primary" size="md" type="submit" loading={savingPrefs}>
            Save Privacy Preferences
          </Button>
        </div>
      </form>

      <div className="border-t border-line/30 pt-6">
        <h3 className="text-body-strong font-semibold text-ink">Active Sessions & Devices</h3>
        <p className="text-caption text-muted mt-1">
          Review browsers and sessions that hold valid authentication cookies for your account.
        </p>

        <div className="mt-4 flex flex-col gap-3">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-4 rounded-sm border border-line/30 bg-canvas/60 p-4"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="grid size-9 shrink-0 place-items-center rounded-xs bg-raised text-accent">
                  {s.userAgent.toLowerCase().includes('mobile') ? (
                    <Smartphone className="size-5" aria-hidden="true" />
                  ) : (
                    <Laptop className="size-5" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-meta font-medium text-ink">{s.userAgent}</p>
                    {s.current ? <Badge tone="accent">This Device</Badge> : null}
                  </div>
                  <p className="text-caption text-muted">
                    Last active {new Date(s.lastSeenAt).toLocaleString()}
                  </p>
                </div>
              </div>

              {!s.current ? (
                <Button
                  variant="destructive"
                  size="sm"
                  loading={revokingId === s.id}
                  onClick={() => handleRevokeSession(s.id)}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Revoke
                </Button>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
