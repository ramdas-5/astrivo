import Link from 'next/link';
import { getDb } from '@astrivo/database';
import { previewInvite } from '@astrivo/core';
import { optionalSession } from '@/lib/session';
import { AcceptInviteButton } from './accept-button';
import { Badge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

export default async function InviteAcceptancePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const db = getDb();
  const session = await optionalSession();
  const preview = await previewInvite(db, code);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center justify-center px-4 py-16">
      <div className="w-full rounded-md border border-line/30 bg-surface p-6 shadow-raised text-center">
        {preview.valid && preview.hubName && preview.hubId ? (
          <>
            <div className="mx-auto grid size-16 place-items-center rounded-lg border border-line/40 bg-raised text-page font-bold text-ink shadow-pressed">
              {preview.hubName.slice(0, 2).toUpperCase()}
            </div>

            <p className="mt-4 text-caption uppercase tracking-wider text-muted">You have been invited to join</p>
            <h1 className="mt-1 text-section font-semibold text-ink">{preview.hubName}</h1>

            {preview.hubDescription ? (
              <p className="mt-2 text-meta text-muted">{preview.hubDescription}</p>
            ) : null}

            <div className="my-4 flex items-center justify-center gap-2">
              <Badge tone="accent">Invited by {preview.inviterName ?? 'Community Host'}</Badge>
              {preview.remainingUses !== undefined ? (
                <Badge tone="neutral">{preview.remainingUses} uses left</Badge>
              ) : null}
            </div>

            {session ? (
              <div className="mt-6">
                <AcceptInviteButton code={code} hubId={preview.hubId} />
              </div>
            ) : (
              <div className="mt-6 flex flex-col gap-2">
                <p className="text-caption text-muted mb-2">Sign in or create an account to accept this invitation.</p>
                <Link
                  href={`/sign-in?redirect=/invite/${code}`}
                  className={buttonClass('primary', 'md', 'w-full')}
                >
                  Sign in to join
                </Link>
                <Link
                  href={`/sign-up?redirect=/invite/${code}`}
                  className={buttonClass('secondary', 'md', 'w-full')}
                >
                  Create an account
                </Link>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="mx-auto grid size-14 place-items-center rounded-full bg-danger/10 text-danger">
              !
            </div>
            <h1 className="mt-4 text-section font-semibold text-ink">Invitation Unavailable</h1>
            <p className="mt-2 text-meta text-muted">{preview.reason ?? 'This invitation is not valid.'}</p>
            <div className="mt-6">
              <Link href="/home" className={buttonClass('secondary', 'md', 'w-full')}>
                Return to Astrivo
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
