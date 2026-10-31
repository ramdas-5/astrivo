import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  Compass,
  Hash,
  MessageCircle,
  Plus,
  Search,
  ShieldCheck,
  UserRound,
  UsersRound,
} from 'lucide-react';
import {
  countUnseenNotifications,
  featureFlags,
  getMe,
  listConversations,
  listHubs,
  listNotifications,
} from '@astrivo/core';
import { getDb } from '@astrivo/database';
import { requireSession } from '@/lib/session';
import { Badge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { formatRelative } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const session = await requireSession('/home');
  const db = getDb();
  const flags = featureFlags();
  const [me, hubs, conversations, unseen, notifications] = await Promise.all([
    getMe(db, session.user.id),
    listHubs(db, session.user.id),
    flags.dm ? listConversations(db, session.user.id) : Promise.resolve([]),
    countUnseenNotifications(db, session.user.id),
    listNotifications(db, session.user.id, 6),
  ]);

  return (
    <div className="scroll-contained flex-1">
      <header className="border-b border-line/25 bg-sidebar/40 px-4 py-6 sm:px-6">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-caption uppercase tracking-wide text-muted">Personal home</p>
            <h1 className="mt-1 text-page font-semibold">Good to see you, {me.displayName}.</h1>
            <p className="mt-1 text-meta text-muted">
              {hubs.length === 0
                ? 'Create your first Hub or join one from discovery.'
                : `${hubs.length} ${hubs.length === 1 ? 'Hub' : 'Hubs'} · ${unseen} unread notification${unseen === 1 ? '' : 's'}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/hubs/new" className={buttonClass('primary', 'sm')}>
              <Plus className="size-4" aria-hidden="true" /> New Hub
            </Link>
            <Link href="/discover" className={buttonClass('secondary', 'sm')}>
              <Compass className="size-4" aria-hidden="true" /> Discover
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-5xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-8">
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
                  description="A Hub is a community with rooms, roles and its own audit trail. Create one, or join a public Hub."
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <Link href="/hubs/new" className={buttonClass('primary', 'sm')}>
                        Create a Hub
                      </Link>
                      <Link href="/discover" className={buttonClass('secondary', 'sm')}>
                        Browse discovery
                      </Link>
                    </div>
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
                        <span className="grid size-10 shrink-0 place-items-center rounded-sm border border-line/40 bg-raised text-meta font-semibold">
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
                      <span className="mt-auto flex items-center justify-between pt-1 text-caption">
                        <Badge tone={hub.visibility === 'public' ? 'success' : 'neutral'}>
                          {hub.visibility === 'public' ? 'Public' : 'Private'}
                        </Badge>
                        <span className="flex items-center gap-1 text-ink-secondary">
                          Open <ArrowRight className="size-3.5" aria-hidden="true" />
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {flags.dm ? (
            <section aria-labelledby="dm-heading">
              <div className="flex items-center justify-between gap-2">
                <h2 id="dm-heading" className="text-section font-semibold">
                  Conversations
                </h2>
                <Link href="/messages" className="text-caption text-muted hover:text-ink">
                  Open inbox
                </Link>
              </div>
              {conversations.length === 0 ? (
                <p className="mt-2 rounded-md border border-line/35 bg-surface px-4 py-3 text-meta text-muted">
                  No direct conversations yet. Start one from a member profile.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-line/20 rounded-md border border-line/35 bg-surface">
                  {conversations.slice(0, 5).map((conversation) => (
                    <li key={conversation.id}>
                      <Link
                        href={`/messages/${conversation.id}`}
                        className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-hover"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-meta font-medium">
                            {conversation.title ||
                              conversation.members.map((member) => member.displayName).join(', ')}
                          </span>
                          <span className="block truncate text-caption text-muted">
                            {conversation.lastMessagePreview || 'No messages yet'}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2">
                          {conversation.unreadCount > 0 ? (
                            <Badge tone="accent">{conversation.unreadCount} new</Badge>
                          ) : null}
                          <span className="text-caption text-muted">
                            {conversation.lastMessageAt
                              ? formatRelative(conversation.lastMessageAt)
                              : ''}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
        </div>

        <div className="flex flex-col gap-4">
          <section className="rounded-md border border-line/35 bg-surface p-4" aria-labelledby="setup-heading">
            <h2 id="setup-heading" className="text-section font-semibold">
              Account readiness
            </h2>
            <ul className="mt-3 flex flex-col gap-2 text-meta">
              <ReadinessRow
                done={me.emailVerified}
                label="Email verified"
                href={me.emailVerified ? undefined : '/settings/account'}
                action="Verify"
              />
              <ReadinessRow done={hubs.length > 0} label="Belongs to a Hub" href="/hubs/new" action="Create" />
              <ReadinessRow
                done={conversations.length > 0 || !flags.dm}
                label={flags.dm ? 'Has a direct conversation' : 'Direct messages disabled'}
                href="/messages/new"
                action="Start"
                hideAction={!flags.dm}
              />
              <ReadinessRow done={Boolean(me.bio)} label="Profile has a bio" href="/settings/profile" action="Edit" />
            </ul>
          </section>

          <section className="rounded-md border border-line/35 bg-surface p-4" aria-labelledby="notifications-heading">
            <div className="flex items-center justify-between gap-2">
              <h2 id="notifications-heading" className="flex items-center gap-2 text-section font-semibold">
                <Bell className="size-4 text-accent" aria-hidden="true" /> Recent notifications
              </h2>
              <Link href="/notifications" className="text-caption text-muted hover:text-ink">
                All
              </Link>
            </div>
            {notifications.length === 0 ? (
              <p className="mt-2 text-meta text-muted">Nothing yet. Mentions and invites land here.</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-2">
                {notifications.map((notification) => (
                  <li key={notification.id} className="flex items-start gap-2 text-meta">
                    <span
                      className={`mt-1.5 size-1.5 shrink-0 rounded-full ${notification.seenAt ? 'bg-line/60' : 'bg-danger'}`}
                      aria-label={notification.seenAt ? 'Read' : 'Unread'}
                    />
                    <span className="min-w-0">
                      <span className="block capitalize">{notification.type} notification</span>
                      <span className="block text-caption text-muted">
                        {formatRelative(notification.createdAt)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-md border border-line/35 bg-raised/30 p-4">
            <h2 className="text-section font-semibold">Quick actions</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <QuickAction href="/search" icon={<Search className="size-4" />} label="Search" />
              {flags.dm ? (
                <QuickAction href="/messages/new" icon={<MessageCircle className="size-4" />} label="New message" />
              ) : null}
              <QuickAction href="/settings/privacy" icon={<ShieldCheck className="size-4" />} label="Devices" />
              <QuickAction href={`/u/${me.username}`} icon={<UserRound className="size-4" />} label="Your profile" />
              <QuickAction href="/activity" icon={<UserRound className="size-4" />} label="Activity" />
              <QuickAction href="/hubs" icon={<Hash className="size-4" />} label="Your Hubs" />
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
  hideAction,
}: {
  done: boolean;
  label: string;
  href?: string;
  action: string;
  hideAction?: boolean;
}) {
  return (
    <li className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-2">
        <span
          className={`grid size-4 place-items-center rounded-pill border text-[9px] ${done ? 'border-success bg-success/20 text-success' : 'border-line/50 text-muted'}`}
          aria-hidden="true"
        >
          {done ? '✓' : ''}
        </span>
        {label}
        <span className="sr-only">{done ? 'done' : 'not done'}</span>
      </span>
      {!done && href && !hideAction ? (
        <Link href={href} className="text-caption text-ink-secondary hover:text-ink">
          {action}
        </Link>
      ) : null}
    </li>
  );
}

function QuickAction({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <Link
      href={href}
      className="flex flex-col gap-2 rounded-sm border border-line/35 bg-surface px-3 py-2.5 text-meta text-ink-secondary hover:bg-hover hover:text-ink"
    >
      <span className="text-accent">{icon}</span>
      {label}
    </Link>
  );
}
