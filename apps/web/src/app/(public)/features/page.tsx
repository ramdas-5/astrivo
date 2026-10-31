import Link from 'next/link';
import {
  Bell,
  Camera,
  FileSearch,
  Gauge,
  KeyRound,
  Lock,
  MessageSquareText,
  Mic,
  MonitorUp,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  UserRoundCog,
  UsersRound,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonClass } from '@/components/ui/button';

export const metadata = { title: 'Features' };

const groups = [
  {
    title: 'Conversation',
    items: [
      {
        icon: MessageSquareText,
        title: 'Persistent text rooms',
        body: 'Messages are written to PostgreSQL before acknowledgement. Idempotent client nonces make retries safe; keyset cursors page history without duplicates.',
      },
      {
        icon: MessageSquareText,
        title: 'Replies, reactions, edits',
        body: 'Reply previews stay attached, reactions aggregate per message, and edits show an honest edited timestamp. Deletes tombstone rather than rewrite history.',
      },
      {
        icon: Search,
        title: 'Scoped search',
        body: 'Search only ever returns rooms, messages and people you are authorised to see. Cross-Hub leakage is blocked server-side.',
      },
      {
        icon: Bell,
        title: 'Mentions and notifications',
        body: 'Mention, DM, invite and moderation notifications are recorded as durable rows — not a transient toast.',
      },
    ],
  },
  {
    title: 'Presence and media',
    items: [
      {
        icon: Mic,
        title: 'Live voice rooms',
        body: 'Astrivo issues a scoped LiveKit grant per participant. Speak permission, camera and screen publishing are independent switches.',
      },
      {
        icon: Camera,
        title: 'Camera when you choose',
        body: 'Prejoin checks your devices first. Nothing is published automatically, and the call state reflects real tracks only.',
      },
      {
        icon: MonitorUp,
        title: 'Screen share',
        body: 'Screen publishing requires the screen.publish permission and a fresh token. Revoked permissions close the door on the next revalidation.',
      },
      {
        icon: Gauge,
        title: 'Honest unconfigured state',
        body: 'If LiveKit credentials are absent, voice rooms return MEDIA_NOT_CONFIGURED instead of pretending a call exists.',
      },
    ],
  },
  {
    title: 'Community safety',
    items: [
      {
        icon: ShieldCheck,
        title: 'Server-enforced permissions',
        body: 'Roles grant capabilities. Room overrides can allow or deny a permission for a role or a person. Every socket command re-checks.',
      },
      {
        icon: UserRoundCog,
        title: 'Moderation with receipts',
        body: 'Kick, ban, timeout, unban and report resolution are written to the Hub audit log with actor, target and reason.',
      },
      {
        icon: Lock,
        title: 'Sessions and recovery',
        body: 'Scrypt password hashes, SHA-256 session token hashes, HttpOnly cookies, revocable devices and single-use recovery tokens.',
      },
      {
        icon: FileSearch,
        title: 'Export and deletion',
        body: 'Request a data export or delete your account with password confirmation. Deleting revokes sessions and anonymises authored content.',
      },
    ],
  },
  {
    title: 'Craft and access',
    items: [
      {
        icon: SlidersHorizontal,
        title: 'Pressed Signal design',
        body: 'Semantic tokens, warm material surfaces and inset controls. Light and dark themes with no raw palette escapes in components.',
      },
      {
        icon: UsersRound,
        title: 'Keyboard and touch parity',
        body: 'Dialogs trap focus, menus respond to Escape, room navigation works without hover, and touch targets meet size guidance.',
      },
      {
        icon: KeyRound,
        title: 'Preferences that persist',
        body: 'Theme, density, reduced motion and presence visibility are stored on your account, not just in one browser.',
      },
      {
        icon: MessageSquareText,
        title: 'Direct messages, feature-flagged',
        body: 'One-to-one conversations share the authenticated gateway and privacy rules, and can be disabled per deployment.',
      },
    ],
  },
];

export default function FeaturesPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
      <div className="flex max-w-2xl flex-col gap-3">
        <Badge tone="accent">Product map</Badge>
        <h1 className="text-hero font-semibold tracking-tight">What Astrivo actually does</h1>
        <p className="text-body text-ink-secondary">
          Everything below maps to a running backend behaviour in this build. Where a deployment
          lacks credentials — media or email — the interface says so rather than faking it.
        </p>
      </div>

      <div className="mt-12 flex flex-col gap-12">
        {groups.map((group) => (
          <section key={group.title} aria-labelledby={`group-${group.title}`}>
            <h2 id={`group-${group.title}`} className="text-page font-semibold">
              {group.title}
            </h2>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2">
              {group.items.map((item) => (
                <li
                  key={item.title}
                  className="flex flex-col gap-2 rounded-md border border-line/35 bg-surface p-5"
                >
                  <span className="flex items-center gap-2 text-accent">
                    <item.icon className="size-4" aria-hidden="true" />
                    <h3 className="text-meta font-semibold text-ink">{item.title}</h3>
                  </span>
                  <p className="text-meta text-ink-secondary">{item.body}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="mt-14 flex flex-wrap items-center gap-3 rounded-md border border-line/35 bg-raised/30 p-6">
        <p className="flex-1 text-meta text-ink-secondary">
          Ready to see it with your own community? Create a Hub and invite someone.
        </p>
        <Link href="/sign-up" className={buttonClass('primary')}>
          Create account
        </Link>
        <Link href="/discover" className={buttonClass('secondary')}>
          Browse public Hubs
        </Link>
      </div>
    </div>
  );
}
