import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CalendarDays, MapPin } from 'lucide-react';
import { getPublicProfile } from '@astrivo/core';
import { getDb } from '@astrivo/database';
import { requireSession } from '@/lib/session';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';
import { FriendActionButton } from '@/components/friends/friend-action-button';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  return { title: `@${username} — Astrivo` };
}

function safeExternalLinks(links: string[]): string[] {
  return links.filter((link) => {
    try {
      const url = new URL(link);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      return false;
    }
  });
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const session = await requireSession(`/u/${encodeURIComponent(username)}`);
  const profile = await getPublicProfile(getDb(), username, session.user.id);
  if (!profile) notFound();

  const joined = new Intl.DateTimeFormat('en', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(profile.joinedAt));
  const links = safeExternalLinks(profile.links);

  return (
    <div className="scroll-contained min-h-0 flex-1">
      <header className="border-b border-line/30 bg-surface px-4 py-6 sm:px-6">
        <div className="mx-auto w-full max-w-3xl">
          <Link href="/search?scope=users" className={buttonClass('quiet', 'sm')}>
            <ArrowLeft className="size-4" aria-hidden="true" /> Back to Search
          </Link>
        </div>
      </header>

      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6">
        <article className="rounded-md border border-line/35 bg-surface p-6 shadow-raised">
          <div className="flex flex-wrap items-start gap-5">
            <Avatar name={profile.displayName} color={profile.color} size="xl" />
            <div className="min-w-0 flex-1">
              <h1 className="text-page font-semibold">{profile.displayName}</h1>
              <p className="mt-1 text-meta text-muted">@{profile.username}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-caption text-muted">
                {profile.pronouns ? <Badge tone="neutral">{profile.pronouns}</Badge> : null}
                {profile.location ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3.5" aria-hidden="true" /> {profile.location}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="size-3.5" aria-hidden="true" /> Joined {joined}
                </span>
              </div>
            </div>
            {profile.id !== session.user.id ? (
              <div className="shrink-0">
                <FriendActionButton
                  user={profile}
                  initialStatus={profile.friendshipStatus ?? 'none'}
                  initialRequestId={profile.friendshipRequestId ?? null}
                />
              </div>
            ) : null}
          </div>

          <section className="mt-6" aria-labelledby="profile-bio-heading">
            <h2 id="profile-bio-heading" className="text-section font-semibold">
              About
            </h2>
            <p className="mt-2 whitespace-pre-line text-meta text-ink-secondary">
              {profile.bio || 'This member has not written a bio yet.'}
            </p>
          </section>

          {links.length > 0 ? (
            <section className="mt-6" aria-labelledby="profile-links-heading">
              <h2 id="profile-links-heading" className="text-section font-semibold">
                Links
              </h2>
              <ul className="mt-2 flex flex-col gap-1.5">
                {links.map((link) => (
                  <li key={link} className="min-w-0">
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="break-all text-meta text-accent underline decoration-accent/50 underline-offset-4 hover:decoration-accent"
                    >
                      {link}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </article>
      </div>
    </div>
  );
}
