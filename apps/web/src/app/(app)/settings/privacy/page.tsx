import { getDb } from '@astrivo/database';
import { getMe, listSessions } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { PrivacySettingsForm } from './privacy-form';

export const dynamic = 'force-dynamic';

export default async function SettingsPrivacyPage() {
  const session = await requireSession('/settings/privacy');
  const db = getDb();
  const [me, sessions] = await Promise.all([
    getMe(db, session.user.id),
    listSessions(db, session.user.id),
  ]);

  const sessionDtos = sessions.map((s) => ({
    id: s.id,
    userAgent: s.userAgent ?? 'Unknown Browser / Client',
    createdAt: s.createdAt.toISOString(),
    lastSeenAt: s.lastSeenAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
    current: s.id === session.sessionId,
  }));

  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div>
        <h2 className="text-section font-semibold text-ink">Privacy & Active Sessions</h2>
        <p className="text-meta text-muted">
          Control your presence, direct messaging boundaries, and authorized devices.
        </p>
      </div>

      <PrivacySettingsForm me={me} initialSessions={sessionDtos} />
    </div>
  );
}
