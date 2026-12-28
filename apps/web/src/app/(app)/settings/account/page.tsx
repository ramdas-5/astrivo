import Link from 'next/link';
import { getDb } from '@astrivo/database';
import { getMe } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { buttonClass } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function SettingsAccountPage() {
  const session = await requireSession('/settings/account');
  const me = await getMe(getDb(), session.user.id);

  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div>
        <h2 className="text-section font-semibold text-ink">Account Overview</h2>
        <p className="text-meta text-muted">
          Your core credentials and Astrivo account identifier.
        </p>
      </div>

      <div className="flex flex-col divide-y divide-line/25">
        <div className="flex flex-col justify-between gap-1 py-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-meta font-medium text-ink">Username</p>
            <p className="text-caption text-muted">Unique handle used for mentions across your Hubs.</p>
          </div>
          <span className="font-mono text-meta text-ink-secondary">@{me.username}</span>
        </div>

        <div className="flex flex-col justify-between gap-1 py-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-meta font-medium text-ink">Email Address</p>
            <p className="text-caption text-muted">Used for signing in.</p>
          </div>
          <span className="text-meta text-ink-secondary">{me.email}</span>
        </div>

        <div className="flex flex-col justify-between gap-1 py-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-meta font-medium text-ink">Account Security</p>
            <p className="text-caption text-muted">Manage your account password.</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/settings/password" className={buttonClass('secondary', 'sm')}>
              Change password
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
