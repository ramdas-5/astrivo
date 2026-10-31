import { getDb } from '@astrivo/database';
import { listBlockedUsers } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { BlockedUsersList } from './blocked-list';

export const dynamic = 'force-dynamic';

export default async function SettingsBlockedPage() {
  const session = await requireSession('/settings/blocked');
  const blocked = await listBlockedUsers(getDb(), session.user.id);

  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div>
        <h2 className="text-section font-semibold text-ink">Blocked Users</h2>
        <p className="text-meta text-muted">
          Blocked users cannot send you direct messages or see your presence in shared Hubs.
        </p>
      </div>

      <BlockedUsersList initialBlocked={blocked} />
    </div>
  );
}
