import Link from 'next/link';
import { LifeBuoy, Lock, Mail, ShieldCheck, UserRound, Volume2 } from 'lucide-react';

export const metadata = { title: 'Help' };

const topics = [
  {
    id: 'start',
    icon: UserRound,
    title: 'Getting started',
    body: 'Create an account, verify your email, then create a Hub. You become the Owner, and Astrivo creates a #general text room and a Lounge voice room for you.',
    items: [
      'Passwords need at least 10 characters.',
      'Usernames are 3–32 characters and must start and end with a letter, number or underscore.',
      'Email verification is required before creating Hubs or invites when SMTP is configured.',
    ],
  },
  {
    id: 'voice',
    icon: Volume2,
    title: 'Voice, video and screen share',
    body: 'Media runs on LiveKit. Astrivo requests a scoped token from the server each time you join; your microphone, camera and screen are separate permissions.',
    items: [
      'If the deployment has no LiveKit credentials, the room reports “Media not configured” and will not fake a call.',
      'Use headphones in shared spaces; echo cancellation is requested from the browser.',
      'Leaving a room ends your participation. Closing a tab alone may keep your seat briefly until revalidation.',
    ],
  },
  {
    id: 'moderation',
    icon: ShieldCheck,
    title: 'Roles and moderation',
    body: 'Roles carry capabilities such as room management, message deletion, voice moderation and audit access. Room overrides can allow or deny a capability for a role or person.',
    items: [
      'Kicking removes membership; banned members cannot rejoin until unbanned.',
      'Timeouts preserve membership but block messaging until they expire.',
      'Every moderation action is recorded with the actor and reason in the audit log.',
    ],
  },
  {
    id: 'privacy',
    icon: Lock,
    title: 'Privacy and your data',
    body: 'Sessions are opaque, hashed tokens in HttpOnly cookies. You can review and revoke devices, export your data, and delete your account with password confirmation.',
    items: [
      'Blocking a user hides their messages from your room history.',
      'Presence visibility can be set to online, away or invisible.',
      'Private message bodies are never written to logs.',
    ],
  },
  {
    id: 'accessibility',
    icon: LifeBuoy,
    title: 'Accessibility',
    body: 'Astrivo targets WCAG 2.2 AA. Every interactive control has a visible focus ring, keyboard path and touch alternative.',
    items: [
      'Reduced motion follows your OS setting and can be forced in Accessibility settings.',
      'Message density can be comfortable or compact.',
      'If a control is unreachable by keyboard, report it — that is a bug, not a preference.',
    ],
  },
];

export default function HelpPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-14 sm:px-6">
      <div className="max-w-2xl">
        <h1 className="text-hero font-semibold tracking-tight">Help centre</h1>
        <p className="mt-3 text-body text-ink-secondary">
          Plain answers about how Astrivo behaves. If a deployment capability is missing, the
          product says so here and in the interface.
        </p>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Help topics" className="h-fit rounded-md border border-line/35 bg-surface p-3 lg:sticky lg:top-24">
          <ul className="flex flex-col gap-1">
            {topics.map((topic) => (
              <li key={topic.id}>
                <a
                  href={`#${topic.id}`}
                  className="flex items-center gap-2 rounded-xs px-2 py-1.5 text-meta text-ink-secondary hover:bg-hover hover:text-ink"
                >
                  <topic.icon className="size-4" aria-hidden="true" />
                  {topic.title}
                </a>
              </li>
            ))}
            <li>
              <a
                href="#community"
                className="flex items-center gap-2 rounded-xs px-2 py-1.5 text-meta text-ink-secondary hover:bg-hover hover:text-ink"
              >
                <ShieldCheck className="size-4" aria-hidden="true" /> Community guidelines
              </a>
            </li>
            <li>
              <a
                href="#contact"
                className="flex items-center gap-2 rounded-xs px-2 py-1.5 text-meta text-ink-secondary hover:bg-hover hover:text-ink"
              >
                <Mail className="size-4" aria-hidden="true" /> Contact
              </a>
            </li>
          </ul>
        </nav>

        <div className="flex flex-col gap-8">
          {topics.map((topic) => (
            <section
              key={topic.id}
              id={topic.id}
              className="scroll-mt-24 rounded-md border border-line/35 bg-surface p-5"
            >
              <h2 className="flex items-center gap-2 text-section font-semibold">
                <topic.icon className="size-5 text-accent" aria-hidden="true" />
                {topic.title}
              </h2>
              <p className="mt-2 text-meta text-ink-secondary">{topic.body}</p>
              <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 text-meta text-muted">
                {topic.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ))}

          <section id="community" className="scroll-mt-24 rounded-md border border-line/35 bg-surface p-5">
            <h2 className="text-section font-semibold">Community guidelines</h2>
            <p className="mt-2 text-meta text-ink-secondary">
              Astrivo is a shared surface. Keep it habitable:
            </p>
            <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 text-meta text-muted">
              <li>No harassment, hate or targeted cruelty. Use moderation tools instead of escalating.</li>
              <li>No unsolicited explicit content, spam or invite farming.</li>
              <li>Respect room topics and voice-room consent. Do not record without clear agreement.</li>
              <li>Report rather than retaliate. Reports include a reason and are reviewable by Hub moderators.</li>
            </ul>
          </section>

          <section id="contact" className="scroll-mt-24 rounded-md border border-line/35 bg-raised/30 p-5">
            <h2 className="text-section font-semibold">Contact</h2>
            <p className="mt-2 text-meta text-ink-secondary">
              This build does not operate a support inbox. For self-hosted deployments, use the
              README and the health endpoints to diagnose configuration. Account-level issues can
              be raised through your Hub owner or the operator of this instance.
            </p>
            <p className="mt-3 text-meta">
              <Link href="/status" className="text-link">
                Check service status
              </Link>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
