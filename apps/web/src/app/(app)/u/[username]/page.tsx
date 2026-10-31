import { notFound } from 'next/navigation';
import Link from 'next/link';
import { MapPin, Calendar, Globe, MessageSquare, ShieldAlert, Ban, Check } from 'lucide-react';
import { getDb } from '@astrivo/database';
import { getPublicProfile } from '@astrivo/core';
import { requireSession } from '@/lib/session';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { buttonClass } from '@/components/ui/button';
import { ProfileActions } from './profile-actions';

export const dynamic = 'force-dynamic';

export default async function UserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const session = await requireSession(`/u/${username}`);
  const db = getDb();

  let profile;
  try {
    profile = await getPublicProfile(db, username, session.user.id);
  } catch {
    notFound();
  }

  const joinDate = new Date(profile.joinedAt).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-8">
      <div className="relative overflow-hidden rounded-md border border-line/30 bg-surface shadow-raised">
        {/* Banner Area */}
        <div
          className="h-36 w-full border-b border-line/30"
          style={{
            background: `linear-gradient(135deg, ${profile.color}22, var(--ast-raised))`,
          }}
        />

        <div className="relative -mt-16 px-6 pb-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <div className="rounded-lg border-2 border-line/50 bg-canvas p-1 shadow-raised">
                <Avatar name={profile.displayName} color={profile.color} size="lg" />
              </div>
              <div className="mb-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-section font-bold text-ink">{profile.displayName}</h1>
                  {profile.pronouns ? (
                    <Badge tone="neutral">{profile.pronouns}</Badge>
                  ) : null}
                </div>
                <p className="text-meta text-muted">@{profile.username}</p>
              </div>
            </div>

            <ProfileActions
              targetUserId={profile.id}
              targetUsername={profile.username}
              isSelf={profile.isSelf}
              isBlocked={profile.isBlocked}
            />
          </div>

          {/* Bio & Details */}
          <div className="mt-6 flex flex-col gap-4 border-t border-line/25 pt-4">
            {profile.bio ? (
              <p className="whitespace-pre-wrap text-body text-ink">{profile.bio}</p>
            ) : (
              <p className="italic text-meta text-muted">No bio provided yet.</p>
            )}

            <div className="flex flex-wrap items-center gap-4 text-meta text-muted">
              {profile.location ? (
                <div className="flex items-center gap-1.5">
                  <MapPin className="size-4 text-accent" aria-hidden="true" />
                  <span>{profile.location}</span>
                </div>
              ) : null}

              <div className="flex items-center gap-1.5">
                <Calendar className="size-4 text-accent" aria-hidden="true" />
                <span>Member since {joinDate}</span>
              </div>
            </div>

            {profile.links && profile.links.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {profile.links.map((link) => (
                  <a
                    key={link}
                    href={link.startsWith('http') ? link : `https://${link}`}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="flex items-center gap-1 rounded-sm border border-line/30 bg-raised px-2.5 py-1 text-caption text-ink hover:border-focus"
                  >
                    <Globe className="size-3.5 text-accent" aria-hidden="true" />
                    <span>{link.replace(/^https?:\/\//, '')}</span>
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Public Hubs */}
      <div className="flex flex-col gap-3">
        <h2 className="text-body-strong font-semibold text-ink">Public Hubs</h2>
        {profile.publicHubs.length === 0 ? (
          <div className="rounded-md border border-line/20 bg-surface/50 p-6 text-center text-meta text-muted">
            This user is not an active public member of any Hubs.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {profile.publicHubs.map((hub) => (
              <Link
                key={hub.id}
                href={`/h/${hub.id}`}
                className="flex items-center gap-3 rounded-sm border border-line/30 bg-surface p-3 transition-colors hover:bg-hover"
              >
                <div className="grid size-10 place-items-center rounded-xs border border-line/40 bg-raised text-caption font-bold text-ink">
                  {hub.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-meta font-medium text-ink">{hub.name}</p>
                  <p className="truncate text-caption text-muted">/{hub.slug}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
