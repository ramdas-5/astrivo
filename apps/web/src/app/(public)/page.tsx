import Link from 'next/link';
import {
  ArrowRight,
  AudioLines,
  Blocks,
  KeyRound,
  MessageSquareText,
  MonitorUp,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import { buttonClass } from '@/components/ui/button';

export const metadata = {
  title: 'Astrivo — A Universe Where Chats and Voices Meet',
};

const pillars = [
  {
    icon: MessageSquareText,
    title: 'Conversation that stays put',
    body: 'Messages persist in PostgreSQL before anyone sees a delivery tick. Reload, reconnect, or return next week — the thread is still there, in order.',
  },
  {
    icon: AudioLines,
    title: 'Voice you can walk into',
    body: 'Drop into a voice room, publish your microphone, camera or screen. LiveKit carries the media; Astrivo carries the permissions.',
  },
  {
    icon: ShieldCheck,
    title: 'Permissions on the server',
    body: 'Every room read, socket subscription, media grant and moderation action is authorised server-side. Hidden buttons are never the security boundary.',
  },
  {
    icon: Blocks,
    title: 'Hubs, not endless servers',
    body: 'Group rooms into categories, give roles real capabilities, and keep each community’s access rules clear and legible.',
  },
];

export default function LandingPage() {
  return (
    <>
      <section className="border-b border-line/30 bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start gap-6 px-4 py-16 sm:px-6 lg:py-24">
          <p className="rounded-pill border border-accent/30 bg-accent/10 px-3 py-1 text-caption font-medium text-accent">
            A calmer place to gather
          </p>
          <h1 className="max-w-3xl text-hero font-semibold tracking-tight sm:text-[44px] sm:leading-[50px]">
            A universe where chats and voices meet.
          </h1>
          <p className="max-w-2xl text-body text-ink-secondary">
            Astrivo gives your community one workspace for persistent text rooms and live voice or
            video — with real roles, real moderation and a design that stays out of the way.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/sign-up" className={buttonClass('primary', 'lg')}>
              Create your Hub <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link href="/sign-in" className={buttonClass('secondary', 'lg')}>
              Sign in
            </Link>
          </div>
          <p className="text-caption text-muted">
            Private, invitation-only Hubs. No card required.
          </p>
        </div>
      </section>

      <section aria-labelledby="pillars-heading" className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex max-w-2xl flex-col gap-2">
          <h2 id="pillars-heading" className="text-page font-semibold">
            Built for the parts that have to actually work
          </h2>
          <p className="text-meta text-muted">
            No decorative dashboards. Every primary action reaches a real backend behaviour, and
            unavailable capabilities say so plainly.
          </p>
        </div>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {pillars.map((pillar) => (
            <li
              key={pillar.title}
              className="flex flex-col gap-3 rounded-md border border-line/35 bg-surface p-5 shadow-raised"
            >
              <span className="grid size-10 place-items-center rounded-sm bg-accent/10 text-accent">
                <pillar.icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="text-section font-semibold">{pillar.title}</h3>
              <p className="text-meta text-ink-secondary">{pillar.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-y border-line/30 bg-sidebar py-14">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div className="flex flex-col gap-3">
            <h2 className="text-page font-semibold">From account to live room in four steps</h2>
            <p className="text-meta text-muted">
              Astrivo is deliberately ordered: identity, community, conversation, media. Nothing
              asks for a camera before it knows who you are.
            </p>
          </div>
          <ol className="flex flex-col gap-3">
            {[
              ['Create an account', 'Choose a display name and username, then sign in.'],
              ['Start a Hub', 'You become the Owner; default text and voice rooms are created for you.'],
              ['Invite your people', 'Share a revocable invite with a use limit and expiry.'],
              ['Talk, listen, publish', 'Persistent chat first; LiveKit media only when it is configured.'],
            ].map(([title, body], index) => (
              <li
                key={title}
                className="flex gap-4 rounded-md border border-line/35 bg-surface p-4"
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-pill bg-accent text-caption font-semibold text-on-accent">
                  {index + 1}
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="text-meta font-semibold">{title}</h3>
                  <p className="text-meta text-muted">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-col items-start gap-5 rounded-lg border border-line/35 bg-surface p-8 shadow-raised sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2">
            <h2 className="text-page font-semibold">Bring your people somewhere quieter.</h2>
            <p className="max-w-xl text-meta text-ink-secondary">
              Create a community in a minute. Keep the history, the roles and the receipts.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/sign-up" className={buttonClass('primary', 'lg')}>
              Start a Hub
            </Link>
            <Link href="/sign-in" className={buttonClass('secondary', 'lg')}>
              Sign in
            </Link>
          </div>
        </div>
        <div className="mt-6 grid gap-3 text-caption text-muted sm:grid-cols-3">
          <p className="flex items-center gap-2">
            <UsersRound className="size-4 text-accent" aria-hidden="true" /> Member roles with real capabilities
          </p>
          <p className="flex items-center gap-2">
            <MonitorUp className="size-4 text-accent" aria-hidden="true" /> Screen share with server-issued grants
          </p>
          <p className="flex items-center gap-2">
            <KeyRound className="size-4 text-accent" aria-hidden="true" /> HttpOnly sessions
          </p>
        </div>
      </section>
    </>
  );
}
