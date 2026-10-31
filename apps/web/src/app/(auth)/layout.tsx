import Link from 'next/link';
import type { ReactNode } from 'react';
import { BrandMark } from '@/components/brand';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[0.9fr_1.1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-line/30 bg-rail p-10 lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-80"
          style={{
            background:
              'radial-gradient(55% 45% at 20% 10%, color-mix(in srgb, var(--ast-raised) 65%, transparent), transparent 75%), radial-gradient(40% 40% at 85% 80%, color-mix(in srgb, var(--ast-accent) 12%, transparent), transparent 75%)',
          }}
        />
        <Link href="/" className="relative flex items-center gap-2" aria-label="Astrivo home">
          <BrandMark size={26} className="text-accent" />
          <span className="text-section font-semibold tracking-tight">Astrivo</span>
        </Link>
        <div className="relative flex max-w-sm flex-col gap-4">
          <p className="text-page font-semibold leading-snug">
            A universe where chats and voices meet.
          </p>
          <p className="text-meta text-ink-secondary">
            Persistent rooms, real roles, live voice. Everything you say stays where you said it —
            and only the people you invited can hear it.
          </p>
          <ul className="mt-2 flex flex-col gap-2 text-meta text-muted">
            <li>• Server-enforced permissions</li>
            <li>• Session control and data export</li>
            <li>• Honest unconfigured media state</li>
          </ul>
        </div>
        <p className="relative text-caption text-muted">
          Pressed Signal design · WCAG 2.2 AA target
        </p>
      </aside>

      <main id="main-content" className="flex flex-col">
        <div className="flex items-center justify-between border-b border-line/25 px-4 py-3 lg:hidden">
          <Link href="/" className="flex items-center gap-2" aria-label="Astrivo home">
            <BrandMark size={22} className="text-accent" />
            <span className="text-body-strong font-semibold">Astrivo</span>
          </Link>
          <Link href="/" className="text-meta text-ink-secondary hover:text-ink">
            Back to site
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </main>
    </div>
  );
}
