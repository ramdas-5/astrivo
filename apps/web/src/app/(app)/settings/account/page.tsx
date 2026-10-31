import Link from 'next/link';
import { getDb } from '@astrivo/database';
import { getMe } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { Badge } from '@/components/ui/badge';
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
            <p className="text-caption text-muted">Unique handle used for mentions and direct messages.</p>
          </div>
          <span className="font-mono text-meta text-ink-secondary">@{me.username}</span>
        </div>

        <div className="flex flex-col justify-between gap-1 py-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-meta font-medium text-ink">Email Address</p>
              {me.emailVerified ? (
                <Badge tone="success">Verified</Badge>
              ) : (
                <Badge tone="warning">Pending Verification</Badge>
              )}
            </div>
            <p className="text-caption text-muted">Used for login and security recovery.</p>
          </div>
          <span className="text-meta text-ink-secondary">{me.email}</span>
        </div>

        <div className="flex flex-col justify-between gap-1 py-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-meta font-medium text-ink">Account Security</p>
            <p className="text-caption text-muted">Manage your password and active login devices.</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/settings/password" className={buttonClass('secondary', 'sm')}>
              Change password
            </Link>
            <Link href="/settings/privacy" className={buttonClass('secondary', 'sm')}>
              View sessions
            </Link>
          </div>
        </div>
      </div>

      <div className="rounded-sm border border-danger/30 bg-danger/5 p-4 mt-4">
        <h3 className="text-body-strong font-semibold text-danger">Delete Account</h3>
        <p className="text-caption text-muted mt-1">
          Once your account is deleted, your profile is permanently soft-deleted, active memberships are revoked,
          and your personal sessions are invalidated immediately.
        </p>
        <div className="mt-3">
          <Link href="/settings/data" className={buttonClass('destructive', 'sm')}>
            Manage data & account deletion
          </Link>
        </div>
      </div>
    </div>
  );
}
