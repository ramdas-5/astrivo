import Link from 'next/link';
import { ArrowLeft, ShieldAlert, ShieldCheck, CheckCircle } from 'lucide-react';
import { getPool } from '@astrivo/database';
import { requireSession } from '@/lib/session';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';

export const dynamic = 'force-dynamic';

export default async function PlatformTrustPage() {
  await requireSession('/admin/trust');
  const pool = getPool();

  // Query platform reports
  let reports: Array<{
    id: string;
    hub_name: string;
    reporter_name: string;
    reason: string;
    status: string;
    created_at: Date;
  }> = [];

  try {
    const res = await pool.query(`
      SELECT r.id, h.name as hub_name, u.display_name as reporter_name, r.reason, r.status, r.created_at
      FROM moderation_reports r
      INNER JOIN hubs h ON h.id = r.hub_id
      INNER JOIN users u ON u.id = r.reporter_id
      ORDER BY r.created_at DESC
      LIMIT 50
    `);
    reports = res.rows;
  } catch {
    // ignore
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col p-4 md:p-8">
      <div className="mb-6 flex items-center gap-3 border-b border-line/30 pb-4">
        <Link
          href="/admin"
          className="grid size-9 place-items-center rounded-sm text-ink-secondary hover:bg-hover hover:text-ink"
          aria-label="Back to admin"
        >
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Link>
        <div>
          <h1 className="text-page font-bold tracking-tight text-ink">Trust & Safety Oversight</h1>
          <p className="text-meta text-muted">
            Platform-wide trust review and reports across all Astrivo communities.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-6">
        {reports.length === 0 ? (
          <EmptyState
            title="Zero escalated reports"
            description="No platform safety escalations have been logged across any communities."
            icon={<ShieldCheck className="size-6 text-success" aria-hidden="true" />}
          />
        ) : (
          <div className="flex flex-col gap-2">
            {reports.map((report) => (
              <div
                key={report.id}
                className="flex items-center justify-between gap-4 rounded-md border border-line/30 bg-surface p-4 shadow-raised"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="grid size-9 shrink-0 place-items-center rounded-xs bg-danger/10 text-danger">
                    <ShieldAlert className="size-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-meta font-semibold text-ink">{report.reason}</p>
                      <Badge tone={report.status === 'open' ? 'danger' : 'neutral'}>
                        {report.status}
                      </Badge>
                    </div>
                    <p className="text-caption text-muted">
                      Hub: {report.hub_name} · Reported by {report.reporter_name}
                    </p>
                  </div>
                </div>

                <span className="text-caption text-muted shrink-0">
                  {new Date(report.created_at).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
