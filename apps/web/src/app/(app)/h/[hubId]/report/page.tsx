import { notFound } from 'next/navigation';
import { getDb } from '@astrivo/database';
import { getHubAccess } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { ReportForm } from './report-form';

export const dynamic = 'force-dynamic';

export default async function HubReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ hubId: string }>;
  searchParams: Promise<{ targetId?: string; targetType?: string }>;
}) {
  const { hubId } = await params;
  const { targetId, targetType } = await searchParams;
  const session = await requireSession(`/h/${hubId}/report`);
  const access = await getHubAccess(getDb(), hubId, session.user.id);
  if (!access) notFound();

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col p-4 md:p-8">
      <div className="mb-6 flex flex-col gap-1 border-b border-line/30 pb-4">
        <h1 className="text-page font-bold tracking-tight text-ink">Submit Moderation Report</h1>
        <p className="text-meta text-muted">
          Confidential report for {access.hub.name} moderators and trust & safety.
        </p>
      </div>

      <ReportForm
        hubId={hubId}
        initialTargetId={targetId ?? ''}
        initialTargetType={(targetType as 'message' | 'user') ?? 'user'}
      />
    </div>
  );
}
