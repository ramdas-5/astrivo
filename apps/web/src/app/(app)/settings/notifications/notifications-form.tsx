'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';

export function NotificationsForm() {
  const toast = useToast();
  const [mentions, setMentions] = useState(true);
  const [directMessages, setDirectMessages] = useState(true);
  const [roomActivity, setRoomActivity] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      toast.success('Notification preferences saved.');
    }, 300);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={mentions}
            onChange={(e) => setMentions(e.target.checked)}
            className="mt-1 size-4 rounded accent-accent"
          />
          <div>
            <p className="text-meta font-medium text-ink">Direct @mentions</p>
            <p className="text-caption text-muted">
              Receive notifications whenever someone mentions your username in any accessible room.
            </p>
          </div>
        </label>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={directMessages}
            onChange={(e) => setDirectMessages(e.target.checked)}
            className="mt-1 size-4 rounded accent-accent"
          />
          <div>
            <p className="text-meta font-medium text-ink">Direct Messages</p>
            <p className="text-caption text-muted">
              Get notified immediately for incoming 1-on-1 and group direct messages.
            </p>
          </div>
        </label>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={roomActivity}
            onChange={(e) => setRoomActivity(e.target.checked)}
            className="mt-1 size-4 rounded accent-accent"
          />
          <div>
            <p className="text-meta font-medium text-ink">All Room Activity</p>
            <p className="text-caption text-muted">
              Notify for every message posted in your subscribed rooms (recommended off for busy Hubs).
            </p>
          </div>
        </label>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={soundEnabled}
            onChange={(e) => setSoundEnabled(e.target.checked)}
            className="mt-1 size-4 rounded accent-accent"
          />
          <div>
            <p className="text-meta font-medium text-ink">Audio Cues</p>
            <p className="text-caption text-muted">
              Play a subtle sound when you receive an alert or join/leave a voice room.
            </p>
          </div>
        </label>
      </div>

      <div className="flex justify-start pt-2">
        <Button variant="primary" size="md" type="submit" loading={saving}>
          Save Preferences
        </Button>
      </div>
    </form>
  );
}
