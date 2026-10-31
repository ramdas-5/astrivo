import type { ReactNode } from 'react';
import { requireSession } from '@/lib/session';
import { SettingsNav } from './settings-nav';

export const dynamic = 'force-dynamic';

export default async function SettingsLayout({ children }: { children: ReactNode }) {
  await requireSession('/settings/profile');

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col p-4 md:p-8">
      <div className="mb-6 flex flex-col gap-1 border-b border-line/30 pb-4">
        <h1 className="text-page font-bold tracking-tight text-ink">Settings</h1>
        <p className="text-meta text-muted">
          Manage your account, appearance, privacy, and preferences across the Astrivo universe.
        </p>
      </div>

      <div className="flex flex-col gap-8 md:flex-row md:items-start">
        <SettingsNav />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
