import Link from 'next/link';
import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { BrandMark } from '@/components/brand';

const highlights = [
  'Server-enforced permissions',
  'Persistent message history',
  'Honest unconfigured media state',
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh bg-canvas lg:grid-cols-[0.9fr_1.1fr]">
      <aside className="hidden flex-col justify-between border-r border-line/30 bg-sidebar p-10 lg:flex">
        <Link href="/" className="flex items-center gap-2" aria-label="Astrivo home">
          <BrandMark size={26} className="text-accent" />
          <span className="text-section font-semibold tracking-tight">Astrivo</span>
        </Link>
        <div className="flex max-w-sm flex-col gap-4">
          <p className="text-page font-semibold leading-snug">
            A universe where chats and voices meet.
          </p>
          <p className="text-meta text-ink-secondary">
            Persistent rooms, real roles, live voice. Everything you say stays where you said it —
            and only the people you invited can hear it.
          </p>
          <ul className="mt-2 flex flex-col gap-2 text-meta text-ink-secondary">
            {highlights.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <span className="grid size-5 shrink-0 place-items-center rounded-pill bg-accent/10 text-accent">
                  <Check className="size-3" aria-hidden="true" />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-caption text-muted">Persistent text · Live voice · Accessible by design</p>
      </aside>

      <main id="main-content" className="flex flex-col">
        <div className="flex items-center justify-between border-b border-line/30 bg-surface px-4 py-3 lg:hidden">
          <Link href="/" className="flex items-center gap-2" aria-label="Astrivo home">
            <BrandMark size={22} className="text-accent" />
            <span className="text-body-strong font-semibold">Astrivo</span>
          </Link>
          <Link href="/" className="text-meta text-ink-secondary hover:text-ink">
            Back to site
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
          <div className="w-full max-w-md rounded-lg border border-line/30 bg-surface p-6 shadow-raised sm:p-8">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
