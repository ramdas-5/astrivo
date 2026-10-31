import { getDb } from '@astrivo/database';
import { getMe } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { AccessibilityForm } from './accessibility-form';

export const dynamic = 'force-dynamic';

export default async function SettingsAccessibilityPage() {
  const session = await requireSession('/settings/accessibility');
  const me = await getMe(getDb(), session.user.id);

  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div>
        <h2 className="text-section font-semibold text-ink">Accessibility & Appearance</h2>
        <p className="text-meta text-muted">
          Customize contrast, motion, and spacing to fit your personal comfort and device needs.
        </p>
      </div>

      <AccessibilityForm preferences={me.preferences} />
    </div>
  );
}
