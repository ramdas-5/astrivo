'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { MeDto } from '@astrivo/contracts';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Field, TextAreaField } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { Avatar } from '@/components/ui/avatar';

export function ProfileForm({ me }: { me: MeDto }) {
  const router = useRouter();
  const toast = useToast();

  const [displayName, setDisplayName] = useState(me.displayName);
  const [pronouns, setPronouns] = useState(me.pronouns ?? '');
  const [bio, setBio] = useState(me.bio ?? '');
  const [location, setLocation] = useState(me.location ?? '');
  const [linksText, setLinksText] = useState((me.links ?? []).join('\n'));
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const links = linksText
        .split('\n')
        .map((l: string) => l.trim())
        .filter(Boolean);

      await apiFetch('/api/v1/me', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName,
          pronouns: pronouns || null,
          bio: bio || null,
          location: location || null,
          links,
        }),
      });

      toast.success('Profile updated successfully.');
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="flex items-center gap-4 rounded-sm border border-line/30 bg-canvas p-4">
        <Avatar name={displayName || me.username} size="lg" />
        <div className="flex flex-col gap-1">
          <p className="text-meta font-medium text-ink">Avatar</p>
          <p className="text-caption text-muted">
            Your initials are used as a consistent, accessible avatar across Astrivo.
          </p>
        </div>
      </div>

      <Field
        label="Display name"
        value={displayName}
        onChange={(e) => setDisplayName(e.target.value)}
        required
        maxLength={40}
        hint="The public name other members see in rooms and channels."
      />

      <Field
        label="Pronouns"
        value={pronouns}
        onChange={(e) => setPronouns(e.target.value)}
        maxLength={30}
        placeholder="e.g. they/them, she/her, he/him"
      />

      <TextAreaField
        label="Bio"
        value={bio}
        onChange={(e) => setBio(e.target.value)}
        rows={4}
        maxLength={300}
        hint="Up to 300 characters."
      />

      <Field
        label="Location"
        value={location}
        onChange={(e) => setLocation(e.target.value)}
        maxLength={60}
        placeholder="e.g. London, UK or GMT+5"
      />

      <TextAreaField
        label="Links"
        value={linksText}
        onChange={(e) => setLinksText(e.target.value)}
        rows={3}
        placeholder="https://github.com/yourname"
        hint="One URL per line. Up to 4 links."
      />

      <div className="flex justify-end pt-3">
        <Button variant="primary" size="md" type="submit" loading={loading}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
