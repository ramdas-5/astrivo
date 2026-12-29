import Link from 'next/link';
import { ArrowRight, Check, Plus, Settings, UsersRound } from 'lucide-react';
import { loadAppShell } from '@/lib/server-data';
import { buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const { me, hubs } = await loadAppShell();

  return (
    <div className="scroll-contained min-h-0 flex-1">
      <header className="border-b border-line/30 bg-surface px-4 py-6 sm:px-6">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-caption uppercase tracking-wide text-muted">Personal home</p>
            <h1 className="mt-1 text-page font-semibold">Good to see you, {me.displayName}.</h1>
            <p className="mt-1 text-meta text-muted">
              {hubs.length === 0
                ? 'Create your first Hub, or join one with an invitation link.'
                : `${hubs.length} ${hubs.length === 1 ? 'Hub' : 'Hubs'}`}
            </p>
          </div>
          <Link href="/hubs/new" className={buttonClass('primary', 'sm')}>
            <Plus className="size-4" aria-hidden="true" /> New Hub
          </Link>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-5xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="hubs-heading">
          <div className="flex items-center justify-between gap-2">
            <h2 id="hubs-heading" className="text-section font-semibold">
              Your Hubs
            </h2>
            <Link href="/hubs" className="text-caption text-muted hover:text-ink">
              Manage all
            </Link>
          </div>
          {hubs.length === 0 ? (
            <div className="mt-3 rounded-md border border-line/35 bg-surface">
              <EmptyState
                icon={<UsersRound className="size-5" aria-hidden="true" />}
                title="No Hubs yet"
                description="A Hub is a community with text rooms, voice rooms and its own roles. Create one, or accept an invitation link from a friend."
                action={
                  <Link href="/hubs/new" className={buttonClass('primary', 'sm')}>
                    Create a Hub
                  </Link>
                }
              />
            </div>
          ) : (
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {hubs.map((hub) => (
                <li key={hub.id}>
                  <Link
                    href={`/h/${hub.id}`}
                    className="flex h-full flex-col gap-2 rounded-md border border-line/35 bg-surface p-4 transition-colors hover:bg-hover"
                  >
                    <span className="flex items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-sm border border-accent/20 bg-accent/10 text-meta font-semibold text-accent">
                        {hub.name.slice(0, 2).toUpperCase()}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-meta font-semibold">{hub.name}</span>
                        <span className="block text-caption text-muted">
                          {hub.memberCount} {hub.memberCount === 1 ? 'member' : 'members'}
                          {hub.roleName ? ` · ${hub.roleName}` : ''}
                        </span>
                      </span>
                    </span>
                    <span className="line-clamp-2 text-caption text-muted">
                      {hub.description || 'No description yet.'}
                    </span>
                    <span className="mt-auto flex items-center justify-end pt-1 text-caption text-ink-secondary">
                      Open <ArrowRight className="size-3.5" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="flex flex-col gap-4">
          <section className="rounded-md border border-line/35 bg-surface p-4" aria-labelledby="setup-heading">
            <h2 id="setup-heading" className="text-section font-semibold">
              Account readiness
            </h2>
            <ul className="mt-3 flex flex-col gap-2 text-meta">
              <ReadinessRow done={hubs.length > 0} label="Belongs to a Hub" href="/hubs/new" action="Create" />
              <ReadinessRow done={Boolean(me.bio)} label="Profile has a bio" href="/settings/profile" action="Edit" />
            </ul>
          </section>

          <section className="rounded-md border border-line/35 bg-surface p-4" aria-labelledby="account-heading">
            <h2 id="account-heading" className="text-section font-semibold">
              Account
            </h2>
            <div className="mt-3 flex flex-col gap-2">
              <Link
                href="/settings/profile"
                className="flex items-center gap-2 rounded-sm border border-line/35 bg-surface px-3 py-2.5 text-meta text-ink-secondary hover:bg-hover hover:text-ink"
              >
                <Settings className="size-4 text-accent" aria-hidden="true" /> Profile settings
              </Link>
              <Link
                href="/settings/account"
                className="flex items-center gap-2 rounded-sm border border-line/35 bg-surface px-3 py-2.5 text-meta text-ink-secondary hover:bg-hover hover:text-ink"
              >
                <Settings className="size-4 text-accent" aria-hidden="true" /> Account settings
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function ReadinessRow({
  done,
  label,
  href,
  action,
}: {
  done: boolean;
  label: string;
  href: string;
  action: string;
}) {
  return (
    <li className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-2">
        <span
          className={`grid size-4 place-items-center rounded-pill border ${done ? 'border-success/40 bg-success/10 text-success' : 'border-line/50 text-muted'}`}
          aria-hidden="true"
        >
          {done ? <Check className="size-2.5" strokeWidth={3} /> : null}
        </span>
        {label}
        <span className="sr-only">{done ? 'done' : 'not done'}</span>
      </span>
      {!done ? (
        <Link href={href} className="text-caption text-ink-secondary hover:text-ink">
          {action}
        </Link>
      ) : null}
    </li>
  );
}
