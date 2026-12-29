import Link from 'next/link';
import { Hash, Settings, UserPlus, UsersRound, Volume2 } from 'lucide-react';
import { loadHubShell } from '@/lib/server-data';
import { Badge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LeaveHubButton } from '@/components/hub/leave-hub-button';

export const dynamic = 'force-dynamic';

export default async function HubHomePage({ params }: { params: Promise<{ hubId: string }> }) {
  const { hubId } = await params;
  const result = await loadHubShell(hubId);
  if (!result.ok) return null;
  const { hub, categories, memberCount, permissions, roles, isOwner } = result.data;

  const textRooms = categories.flatMap((category) => category.rooms).filter((room) => room.kind === 'text');
  const voiceRooms = categories.flatMap((category) => category.rooms).filter((room) => room.kind === 'voice');

  return (
    <div className="scroll-contained min-h-0 flex-1">
      <header className="border-b border-line/30 bg-surface px-4 py-6 sm:px-6">
        <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-4">
              <span className="grid size-14 shrink-0 place-items-center rounded-md border border-accent/20 bg-accent/10 text-section font-semibold text-accent">
                {hub.name.slice(0, 2).toUpperCase()}
              </span>
              <div>
                <h1 className="flex flex-wrap items-center gap-2 text-page font-semibold">
                  {hub.name}
                  <Badge tone={hub.visibility === 'public' ? 'success' : 'neutral'}>
                    {hub.visibility === 'public' ? 'Public' : 'Private'}
                  </Badge>
                </h1>
                <p className="mt-1 flex flex-wrap items-center gap-3 text-caption text-muted">
                  <span className="flex items-center gap-1">
                    <UsersRound className="size-3.5" aria-hidden="true" /> {memberCount}{' '}
                    {memberCount === 1 ? 'member' : 'members'}
                  </span>
                  <span>
                    Your role: {roles.length > 0 ? roles.map((role) => role.name).join(', ') : 'Member'}
                  </span>
                  <span>
                    {textRooms.length} text · {voiceRooms.length} voice
                  </span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {permissions.invite ? (
                <Link href={`/h/${hub.id}/invites`} className={buttonClass('secondary', 'sm')}>
                  <UserPlus className="size-4" aria-hidden="true" /> Invite
                </Link>
              ) : null}
              {permissions.manageHub ? (
                <Link href={`/h/${hub.id}/admin`} className={buttonClass('quiet', 'sm')}>
                  <Settings className="size-4" aria-hidden="true" /> Settings
                </Link>
              ) : null}
              {!isOwner ? <LeaveHubButton hubId={hub.id} hubName={hub.name} /> : null}
            </div>
          </div>
          {hub.description ? (
            <p className="max-w-2xl text-body text-ink-secondary">{hub.description}</p>
          ) : (
            <p className="max-w-2xl text-meta text-muted">
              No description yet.
              {permissions.manageHub ? ' Add one in Hub settings so people know what this place is for.' : ''}
            </p>
          )}
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-6 sm:px-6">
        {categories.every((category) => category.rooms.length === 0) ? (
          <EmptyState
            icon={<Hash className="size-5" aria-hidden="true" />}
            title="No rooms yet"
            description={
              permissions.manageRooms
                ? 'Create a text room for conversation and a voice room for live talk.'
                : 'A moderator has not created any rooms yet.'
            }
            action={
              permissions.manageRooms ? (
                <Link href={`/h/${hub.id}/admin/rooms`} className={buttonClass('primary')}>
                  Create a room
                </Link>
              ) : undefined
            }
          />
        ) : (
          categories.map((category) => (
            <section key={category.id} aria-labelledby={`cat-${category.id}`}>
              <div className="flex items-center justify-between gap-2">
                <h2 id={`cat-${category.id}`} className="text-section font-semibold">
                  {category.name}
                </h2>
                {permissions.manageRooms ? (
                  <Link
                    href={`/h/${hub.id}/admin/rooms`}
                    className="text-caption text-muted hover:text-ink"
                  >
                    Manage rooms
                  </Link>
                ) : null}
              </div>
              {category.rooms.length === 0 ? (
                <p className="mt-2 text-meta text-muted">No rooms in this category.</p>
              ) : (
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {category.rooms.map((room) => (
                    <li key={room.id}>
                      <Link
                        href={
                          room.kind === 'voice'
                            ? `/h/${hub.id}/voice/${room.id}`
                            : `/h/${hub.id}/r/${room.id}`
                        }
                        className="flex items-start gap-3 rounded-md border border-line/35 bg-surface p-3 transition-colors hover:bg-hover"
                      >
                        <span className="grid size-8 shrink-0 place-items-center rounded-xs border border-accent/20 bg-accent/10 text-accent">
                          {room.kind === 'voice' ? (
                            <Volume2 className="size-4" aria-hidden="true" />
                          ) : (
                            <Hash className="size-4" aria-hidden="true" />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="flex items-center gap-2 text-meta font-medium">
                            {room.name}
                            {room.kind === 'voice' ? (
                              <Badge tone="neutral">Voice</Badge>
                            ) : null}
                            {(room.unreadCount ?? 0) > 0 ? (
                              <Badge tone="accent">{room.unreadCount} new</Badge>
                            ) : null}
                          </span>
                          <span className="mt-0.5 line-clamp-2 block text-caption text-muted">
                            {room.topic ||
                              (room.kind === 'voice'
                                ? 'Open the room to join the live conversation.'
                                : 'Open the room to read and reply.')}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))
        )}

        <section className="rounded-md border border-line/35 bg-surface p-4">
          <h2 className="text-section font-semibold">Your access</h2>
          <p className="mt-1 text-meta text-muted">
            Roles: {roles.length > 0 ? roles.map((role) => role.name).join(', ') : 'Member'}
          </p>
          <ul className="mt-3 grid gap-1 text-caption text-muted sm:grid-cols-2">
            <li>View rooms: yes</li>
            <li>Create rooms: {permissions.manageRooms ? 'yes' : 'no'}</li>
            <li>Invite members: {permissions.invite ? 'yes' : 'no'}</li>
            <li>Manage membership: {permissions.manageMembers ? 'yes' : 'no'}</li>
            <li>Manage roles: {permissions.manageRoles ? 'yes' : 'no'}</li>
          </ul>
          <p className="mt-3 border-t border-line/30 pt-3 text-caption text-muted">
            {isOwner
              ? 'As the Hub owner, you cannot leave your own Hub.'
              : 'Leaving removes your access to this Hub. You can rejoin if it is public or if you receive a new invite.'}
          </p>
        </section>
      </div>
    </div>
  );
}
