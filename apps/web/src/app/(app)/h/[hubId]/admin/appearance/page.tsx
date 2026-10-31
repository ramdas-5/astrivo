import { notFound } from 'next/navigation';
import { getDb } from '@astrivo/database';
import { getHubAccess } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { AppearanceForm } from './appearance-form';

export const dynamic = 'force-dynamic';

export default async function HubAppearancePage({
  params,
}: {
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const session = await requireSession(`/h/${hubId}/admin/appearance`);
  const access = await getHubAccess(getDb(), hubId, session.user.id);
  if (!access) notFound();

  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div>
        <h2 className="text-section font-semibold text-ink">Hub Appearance & Identity</h2>
        <p className="text-meta text-muted">
          Configure how your Hub presents itself in discovery directories, invite previews, and sidebars.
        </p>
      </div>

      <AppearanceForm
        hubId={hubId}
        initialName={access.hub.name}
        initialSlug={access.hub.slug}
        initialDescription={access.hub.description ?? ''}
        initialVisibility={access.hub.visibility}
        isOwner={access.isOwner}
      />
    </div>
  );
}
