'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldAlert, CheckCircle, XCircle } from 'lucide-react';
import { apiFetch, errorMessage } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';

export interface ReportItem {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  details: string | null;
  status: 'open' | 'resolved' | 'dismissed';
  reporterName: string;
  createdAt: string;
}

export function ModerationQueue({
  hubId,
  initialReports,
}: {
  hubId: string;
  initialReports: ReportItem[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [reports, setReports] = useState(initialReports);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const handleResolve = async (reportId: string, resolution: 'resolved' | 'dismissed') => {
    setResolvingId(reportId);
    try {
      await apiFetch(`/api/v1/reports/${reportId}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ hubId, resolution }),
      });

      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, status: resolution } : r)),
      );
      toast.success(`Report marked as ${resolution}.`);
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setResolvingId(null);
    }
  };

  if (reports.length === 0) {
    return (
      <EmptyState
        title="Moderation queue is clean"
        description="No reports have been submitted for this Hub. All participant activity is in good standing."
        icon={<CheckCircle className="size-6 text-success" aria-hidden="true" />}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {reports.map((report) => (
        <div
          key={report.id}
          className="flex flex-col gap-3 rounded-md border border-line/30 bg-surface p-4 sm:flex-row sm:items-start sm:justify-between shadow-raised"
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="grid size-9 shrink-0 place-items-center rounded-xs bg-danger/10 text-danger mt-0.5">
              <ShieldAlert className="size-5" aria-hidden="true" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  tone={
                    report.status === 'open'
                      ? 'danger'
                      : report.status === 'resolved'
                        ? 'success'
                        : 'neutral'
                  }
                >
                  {report.status}
                </Badge>
                <span className="text-caption text-muted uppercase tracking-wide">
                  Target: {report.targetType}
                </span>
                <span className="text-caption text-muted">
                  {new Date(report.createdAt).toLocaleDateString()}
                </span>
              </div>

              <p className="mt-1 text-meta font-medium text-ink">{report.reason}</p>

              {report.details ? (
                <p className="mt-1 text-caption text-muted bg-canvas/40 p-2 rounded-xs border border-line/20">
                  {report.details}
                </p>
              ) : null}

              <p className="mt-2 text-caption text-muted font-mono">
                Reporter: {report.reporterName} · ID: {report.targetId}
              </p>
            </div>
          </div>

          {report.status === 'open' ? (
            <div className="flex items-center gap-2 shrink-0 pt-2 sm:pt-0">
              <Button
                variant="primary"
                size="sm"
                loading={resolvingId === report.id}
                onClick={() => handleResolve(report.id, 'resolved')}
              >
                Resolve
              </Button>
              <Button
                variant="secondary"
                size="sm"
                loading={resolvingId === report.id}
                onClick={() => handleResolve(report.id, 'dismissed')}
              >
                Dismiss
              </Button>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
