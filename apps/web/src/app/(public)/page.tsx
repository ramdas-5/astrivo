import Link from 'next/link';
import {
  ArrowRight,
  AudioLines,
  Blocks,
  KeyRound,
  MessageSquareText,
  MonitorUp,
  ShieldCheck,
  Sparkles,
  UsersRound,
} from 'lucide-react';
import { buttonClass } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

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
    body: 'Group rooms into categories, give roles real capabilities, and keep each community’s audit trail separate and legible.',
  },
];

const structure = [
  { label: 'Hub rail', detail: 'Every community you belong to' },
  { label: 'Room list', detail: 'Text and voice, grouped by category' },
  { label: 'Conversation', detail: 'Persistent history with replies and reactions' },
  { label: 'Voice dock', detail: 'Your live call follows you across rooms' },
];

export default function LandingPage() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              'radial-gradient(60% 55% at 18% 0%, color-mix(in srgb, var(--ast-raised) 55%, transparent), transparent 70%), radial-gradient(45% 45% at 90% 10%, color-mix(in srgb, var(--ast-accent) 14%, transparent), transparent 75%)',
          }}
        />
        <div className="relative mx-auto grid w-full max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-24">
          <div className="flex flex-col items-start gap-6">
            <Badge tone="accent">
              <Sparkles className="size-3.5" aria-hidden="true" /> A calmer place to gather
            </Badge>
            <h1 className="max-w-xl text-hero font-semibold tracking-tight sm:text-[42px] sm:leading-[46px]">
              A universe where chats and voices meet.
            </h1>
            <p className="max-w-xl text-body text-ink-secondary">
              Astrivo gives your community one workspace for persistent text rooms and live voice
              or video — with real roles, real moderation and a design that feels pressed into the
              surface rather than painted on top of it.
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
              Email verification, session controls and exportable data are included. No card
              required.
            </p>
          </div>

          <div
            className="raised-surface relative rounded-lg border border-line/40 bg-sidebar p-3"
            aria-label="Astrivo workspace structure preview"
            role="img"
          >
            <div className="flex items-center justify-between px-1 pb-3">
              <span className="text-caption uppercase tracking-wide text-muted">Workspace anatomy</span>
              <span className="flex gap-1.5" aria-hidden="true">
                <span className="size-2 rounded-full bg-line/60" />
                <span className="size-2 rounded-full bg-line/40" />
                <span className="size-2 rounded-full bg-line/25" />
              </span>
            </div>
            <div className="grid grid-cols-[52px_1fr] gap-3">
              <div className="flex flex-col items-center gap-2 rounded-md border border-line/30 bg-rail p-2">
                {['H1', 'H2', 'H3'].map((label) => (
                  <span
                    key={label}
                    className="grid size-8 place-items-center rounded-xs border border-line/35 bg-surface text-caption font-semibold text-ink-secondary"
                  >
                    {label}
                  </span>
                ))}
                <span className="mt-1 grid size-8 place-items-center rounded-xs border border-dashed border-line/45 text-muted">
                  +
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-[0.9fr_1.1fr]">
                <div className="flex flex-col gap-2 rounded-md border border-line/30 bg-surface p-3">
                  <span className="text-caption uppercase tracking-wide text-muted">Rooms</span>
                  {['general', 'introductions', 'Lounge'].map((room, index) => (
                    <span
                      key={room}
                      className={`flex items-center justify-between rounded-xs px-2 py-1.5 text-caption ${
                        index === 0 ? 'bg-active text-ink' : 'text-ink-secondary'
                      }`}
                    >
                      {room}
                      <span aria-hidden="true" className="text-muted">
                        {index === 2 ? '◉' : '#'}
                      </span>
                    </span>
                  ))}
                  <span className="mt-2 rounded-xs border border-dashed border-line/40 px-2 py-1.5 text-caption text-muted">
                    + New room
                  </span>
                </div>
                <div className="flex flex-col gap-2 rounded-md border border-line/30 bg-canvas p-3">
                  <span className="text-caption uppercase tracking-wide text-muted">Conversation</span>
                  <div className="h-14 rounded-xs border border-line/25 bg-surface/70 pressed-surface" />
                  <div className="h-14 rounded-xs border border-line/25 bg-surface/70 pressed-surface" />
                  <div className="mt-auto h-9 rounded-xs border border-line/35 bg-surface px-2 py-1.5 text-caption text-muted">
                    Write a message…
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5 px-1">
              {structure.map((item) => (
                <span
                  key={item.label}
                  title={item.detail}
                  className="rounded-pill border border-line/35 bg-surface px-2 py-0.5 text-caption text-ink-secondary"
                >
                  {item.label}
                </span>
              ))}
            </div>
          </div>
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
              <span className="grid size-10 place-items-center rounded-sm border border-line/35 bg-raised text-accent">
                <pillar.icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="text-section font-semibold">{pillar.title}</h3>
              <p className="text-meta text-ink-secondary">{pillar.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-sidebar/60 py-14">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div className="flex flex-col gap-3">
            <h2 className="text-page font-semibold">From account to live room in four steps</h2>
            <p className="text-meta text-muted">
              Astrivo is deliberately ordered: identity, community, conversation, media. Nothing
              asks for a camera before it knows who you are.
            </p>
            <Link href="/features" className="text-link w-fit text-meta">
              See the full feature map
            </Link>
          </div>
          <ol className="flex flex-col gap-3">
            {[
              ['Create an account', 'Verify your email, choose a display name, set privacy defaults.'],
              ['Start a Hub', 'You become the Owner; default text and voice rooms are created for you.'],
              ['Invite your people', 'Share a revocable invite with a use limit and expiry.'],
              ['Talk, listen, publish', 'Persistent chat first; LiveKit media only when it is configured.'],
            ].map(([title, body], index) => (
              <li
                key={title}
                className="flex gap-4 rounded-md border border-line/30 bg-surface/80 p-4"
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
        <div className="raised-surface flex flex-col items-start gap-5 rounded-lg border border-line/40 bg-raised/40 p-8 sm:flex-row sm:items-center sm:justify-between">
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
            <Link href="/discover" className={buttonClass('secondary', 'lg')}>
              Explore public Hubs
            </Link>
          </div>
        </div>
        <div className="mt-6 grid gap-3 text-caption text-muted sm:grid-cols-3">
          <p className="flex items-center gap-2">
            <UsersRound className="size-4" aria-hidden="true" /> Member roles with real capabilities
          </p>
          <p className="flex items-center gap-2">
            <MonitorUp className="size-4" aria-hidden="true" /> Screen share with server-issued grants
          </p>
          <p className="flex items-center gap-2">
            <KeyRound className="size-4" aria-hidden="true" /> HttpOnly sessions you can revoke
          </p>
        </div>
      </section>
    </>
  );
}
