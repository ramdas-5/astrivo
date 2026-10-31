import { getDb } from '@astrivo/database';
import { getMe } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { ProfileForm } from './profile-form';

export const dynamic = 'force-dynamic';

export default async function SettingsProfilePage() {
  const session = await requireSession('/settings/profile');
  const me = await getMe(getDb(), session.user.id);

  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div>
        <h2 className="text-section font-semibold text-ink">Public Profile</h2>
        <p className="text-meta text-muted">
          This information is displayed publicly to other members across your Hubs.
        </p>
      </div>

      <ProfileForm me={me} />
    </div>
  );
}
