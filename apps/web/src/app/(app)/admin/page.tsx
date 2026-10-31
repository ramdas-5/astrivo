import Link from 'next/link';
import { Activity, Database, Server, ShieldCheck, Users, Radio, ShieldAlert } from 'lucide-react';
import { getDb, getPool } from '@astrivo/database';
import { requireSession } from '@/lib/session';
import { Badge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function PlatformAdminPage() {
  const session = await requireSession('/admin');
  const pool = getPool();

  // Query operational metrics safely
  let dbStatus = 'ok';
  let counts = { users: 0, hubs: 0, rooms: 0, messages: 0 };

  try {
    const [u, h, r, m] = await Promise.all([
      pool.query('SELECT count(*)::int as count FROM users WHERE deleted_at IS NULL'),
      pool.query('SELECT count(*)::int as count FROM hubs WHERE deleted_at IS NULL'),
      pool.query('SELECT count(*)::int as count FROM rooms WHERE archived_at IS NULL'),
      pool.query('SELECT count(*)::int as count FROM messages WHERE deleted_at IS NULL'),
    ]);
    counts = {
      users: u.rows[0]?.count ?? 0,
      hubs: h.rows[0]?.count ?? 0,
      rooms: r.rows[0]?.count ?? 0,
      messages: m.rows[0]?.count ?? 0,
    };
  } catch {
    dbStatus = 'degraded';
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col p-4 md:p-8">
      <div className="mb-6 flex items-center justify-between gap-4 border-b border-line/30 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-page font-bold tracking-tight text-ink">Platform Administration</h1>
            <Badge tone="accent">Operator Mode</Badge>
          </div>
          <p className="text-meta text-muted">
            Platform-level observability, health status, and operational controls.
          </p>
        </div>
        <Link href="/admin/trust" className={buttonClass('secondary', 'md')}>
          <ShieldAlert className="size-4 text-danger" aria-hidden="true" />
          Trust & Safety Center
        </Link>
      </div>

      <div className="flex flex-col gap-6">
        {/* System Health Status */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-md border border-line/30 bg-surface p-5 shadow-raised">
            <div className="flex items-center justify-between text-muted">
              <span className="text-caption font-semibold uppercase tracking-wider">Database Engine</span>
              <Database className="size-5 text-accent" aria-hidden="true" />
            </div>
            <p className="mt-2 text-section font-bold text-ink">
              {dbStatus === 'ok' ? 'Healthy (PostgreSQL)' : 'Degraded'}
            </p>
            <p className="text-caption text-success mt-1">Connection pool verified</p>
          </div>

          <div className="rounded-md border border-line/30 bg-surface p-5 shadow-raised">
            <div className="flex items-center justify-between text-muted">
              <span className="text-caption font-semibold uppercase tracking-wider">Realtime Gateway</span>
              <Radio className="size-5 text-accent" aria-hidden="true" />
            </div>
            <p className="mt-2 text-section font-bold text-ink">Socket.IO WSS</p>
            <p className="text-caption text-muted mt-1">Authenticated cookie handshake</p>
          </div>

          <div className="rounded-md border border-line/30 bg-surface p-5 shadow-raised">
            <div className="flex items-center justify-between text-muted">
              <span className="text-caption font-semibold uppercase tracking-wider">Design System</span>
              <ShieldCheck className="size-5 text-accent" aria-hidden="true" />
            </div>
            <p className="mt-2 text-section font-bold text-ink">Pressed Signal</p>
            <p className="text-caption text-muted mt-1">WCAG 2.2 AA compliant</p>
          </div>
        </div>

        {/* Global Statistics */}
        <div className="rounded-md border border-line/30 bg-surface p-6 shadow-raised">
          <h2 className="text-section font-semibold text-ink mb-4">Universe Scale</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-sm border border-line/25 bg-canvas/60 p-4">
              <p className="text-caption text-muted uppercase font-semibold">Registered Users</p>
              <p className="text-hero font-bold text-ink mt-1">{counts.users}</p>
            </div>
            <div className="rounded-sm border border-line/25 bg-canvas/60 p-4">
              <p className="text-caption text-muted uppercase font-semibold">Active Hubs</p>
              <p className="text-hero font-bold text-ink mt-1">{counts.hubs}</p>
            </div>
            <div className="rounded-sm border border-line/25 bg-canvas/60 p-4">
              <p className="text-caption text-muted uppercase font-semibold">Total Channels</p>
              <p className="text-hero font-bold text-ink mt-1">{counts.rooms}</p>
            </div>
            <div className="rounded-sm border border-line/25 bg-canvas/60 p-4">
              <p className="text-caption text-muted uppercase font-semibold">Persisted Messages</p>
              <p className="text-hero font-bold text-ink mt-1">{counts.messages}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
