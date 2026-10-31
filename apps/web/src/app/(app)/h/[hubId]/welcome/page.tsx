import { notFound } from 'next/navigation';
import Link from 'next/link';
import { BookOpen, CheckCircle, ShieldCheck, ArrowRight } from 'lucide-react';
import { getDb } from '@astrivo/database';
import { getHubAccess, getRoomNavigation } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { buttonClass } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function HubWelcomePage({
  params,
}: {
  params: Promise<{ hubId: string }>;
}) {
  const { hubId } = await params;
  const session = await requireSession(`/h/${hubId}/welcome`);
  const db = getDb();

  const access = await getHubAccess(db, hubId, session.user.id);
  if (!access) notFound();

  const { categories } = await getRoomNavigation(db, hubId, session.user.id);
  const firstRoom = categories[0]?.rooms[0];

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col p-4 md:p-8">
      <div className="flex flex-col gap-6 rounded-md border border-line/30 bg-surface p-6 sm:p-8 shadow-raised">
        <div className="flex items-center gap-4">
          <div className="grid size-14 place-items-center rounded-md border border-line/40 bg-raised text-section font-bold text-ink shadow-pressed">
            {access.hub.name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <p className="text-caption uppercase tracking-wider text-muted">Welcome to</p>
            <h1 className="text-section font-bold text-ink">{access.hub.name}</h1>
          </div>
        </div>

        {access.hub.description ? (
          <p className="text-body text-ink border-l-2 border-accent pl-4 italic">
            &ldquo;{access.hub.description}&rdquo;
          </p>
        ) : null}

        <div className="flex flex-col gap-4 border-t border-line/25 pt-6">
          <h2 className="text-body-strong font-semibold text-ink flex items-center gap-2">
            <ShieldCheck className="size-5 text-accent" aria-hidden="true" />
            Community Expectations & Rules
          </h2>

          <ul className="flex flex-col gap-3 text-meta text-ink-secondary">
            <li className="flex items-start gap-3">
              <CheckCircle className="size-4 text-success mt-1 shrink-0" aria-hidden="true" />
              <span>
                <strong>Be respectful and constructive.</strong> Harassment, hate speech, spam, and unsolicited
                advertising are prohibited.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircle className="size-4 text-success mt-1 shrink-0" aria-hidden="true" />
              <span>
                <strong>Respect voice room privacy.</strong> Unannounced recordings, transcribing, or rebroadcasting
                live room conversations without explicit consent violate safety policies.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <CheckCircle className="size-4 text-success mt-1 shrink-0" aria-hidden="true" />
              <span>
                <strong>Stay on topic in specialized rooms.</strong> Post questions, media, and code debugging in
                their dedicated channels.
              </span>
            </li>
          </ul>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-line/25 pt-6">
          <Link href={`/h/${hubId}/members`} className={buttonClass('quiet', 'md')}>
            View Member List
          </Link>

          {firstRoom ? (
            <Link
              href={
                firstRoom.kind === 'voice'
                  ? `/h/${hubId}/voice/${firstRoom.id}`
                  : `/h/${hubId}/r/${firstRoom.id}`
              }
              className={buttonClass('primary', 'md')}
            >
              Enter #{firstRoom.name} <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          ) : (
            <Link href={`/h/${hubId}`} className={buttonClass('primary', 'md')}>
              Enter Hub
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
