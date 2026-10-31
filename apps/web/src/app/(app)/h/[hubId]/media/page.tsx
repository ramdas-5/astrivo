import { notFound } from 'next/navigation';
import { Paperclip, Lock, ShieldAlert } from 'lucide-react';
import { getDb } from '@astrivo/database';
import { getHubAccess } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { EmptyState } from '@/components/ui/empty-state';

export const dynamic = 'force-dynamic';

export default async function HubMediaPage({
  params,
}: {
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const session = await requireSession(`/h/${hubId}/media`);
  const access = await getHubAccess(getDb(), hubId, session.user.id);
  if (!access) notFound();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col p-4 md:p-8">
      <div className="mb-6 flex flex-col gap-1 border-b border-line/30 pb-4">
        <h1 className="text-page font-bold tracking-tight text-ink">Media & Attachments</h1>
        <p className="text-meta text-muted">
          Shared files, images, and attachments across {access.hub.name} text rooms.
        </p>
      </div>

      <div className="flex flex-col gap-6">
        <div className="rounded-md border border-line/30 bg-surface/60 p-5 shadow-raised">
          <div className="flex items-start gap-3">
            <Lock className="size-5 text-accent mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-body-strong font-semibold text-ink">Private Encrypted Object Storage</p>
              <p className="text-meta text-muted mt-1">
                Astrivo enforces zero-trust private attachment authorization. Files are stored in private
                S3-compatible buckets with short-lived presigned URLs and virus quarantine scanning.
              </p>
            </div>
          </div>
        </div>

        <EmptyState
          title="No attachments shared yet"
          description="Uploaded documents and media files shared in this Hub's text rooms will be indexed here for quick retrieval."
          icon={<Paperclip className="size-6 text-accent" aria-hidden="true" />}
        />
      </div>
    </div>
  );
}
