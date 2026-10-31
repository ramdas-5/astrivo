import { notFound } from 'next/navigation';
import { Plug, Shield, Bot, Webhook } from 'lucide-react';
import { getDb } from '@astrivo/database';
import { getHubAccess } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function HubAdminIntegrationsPage({
  params,
}: {
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const session = await requireSession(`/h/${hubId}/admin/integrations`);
  const access = await getHubAccess(getDb(), hubId, session.user.id);
  if (!access) notFound();

  return (
    <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 shadow-raised">
      <div>
        <h2 className="text-section font-semibold text-ink">External Integrations & Webhooks</h2>
        <p className="text-meta text-muted">
          Connect your GitHub repositories, notification webhooks, and automation bots to {access.hub.name}.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4 rounded-sm border border-line/30 bg-canvas/60 p-4">
          <div className="flex items-center gap-3">
            <Webhook className="size-5 text-accent" aria-hidden="true" />
            <div>
              <div className="flex items-center gap-2">
                <p className="text-meta font-medium text-ink">Inbound Webhooks</p>
                <Badge tone="neutral">Roadmap P1</Badge>
              </div>
              <p className="text-caption text-muted">
                Post automated alerts and messages into text rooms using cryptographically signed webhooks.
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" disabled>
            Configure
          </Button>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-sm border border-line/30 bg-canvas/60 p-4">
          <div className="flex items-center gap-3">
            <Bot className="size-5 text-accent" aria-hidden="true" />
            <div>
              <div className="flex items-center gap-2">
                <p className="text-meta font-medium text-ink">Community Bot API</p>
                <Badge tone="neutral">Roadmap P2</Badge>
              </div>
              <p className="text-caption text-muted">
                Scoped service bot accounts with least-privilege permission grants.
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" disabled>
            Configure
          </Button>
        </div>
      </div>
    </div>
  );
}
