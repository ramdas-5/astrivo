import Link from 'next/link';
import type { ReactNode } from 'react';
import { BrandMark, Wordmark } from '@/components/brand';
import { buttonClass } from '@/components/ui/button';
import { optionalSession } from '@/lib/session';

const links = [
  { href: '/features', label: 'Features' },
  { href: '/discover', label: 'Discover' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/help', label: 'Help' },
];

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const session = await optionalSession();

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-line/25 bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
          <Link href="/" aria-label="Astrivo home" className="flex items-center gap-2">
            <BrandMark size={24} className="text-accent" />
            <Wordmark />
          </Link>
          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-sm px-3 py-2 text-meta text-ink-secondary transition-colors hover:bg-surface hover:text-ink"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {session ? (
              <Link href="/home" className={buttonClass('primary', 'sm')}>
                Open Astrivo
              </Link>
            ) : (
              <>
                <Link href="/sign-in" className={buttonClass('quiet', 'sm')}>
                  Sign in
                </Link>
                <Link href="/sign-up" className={buttonClass('primary', 'sm')}>
                  Create account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="hairline-top mt-16 bg-rail/60">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="flex flex-col gap-3">
            <Wordmark />
            <p className="max-w-xs text-meta text-muted">
              Persistent conversations and live voices for communities that would rather stay in
              touch than keep up.
            </p>
          </div>
          <FooterColumn
            title="Product"
            items={[
              { href: '/features', label: 'Features' },
              { href: '/discover', label: 'Discover Hubs' },
              { href: '/pricing', label: 'Pricing' },
              { href: '/status', label: 'Status' },
            ]}
          />
          <FooterColumn
            title="Account"
            items={[
              { href: '/sign-in', label: 'Sign in' },
              { href: '/sign-up', label: 'Create account' },
              { href: '/forgot-password', label: 'Reset password' },
              { href: '/settings/profile', label: 'Settings' },
            ]}
          />
          <FooterColumn
            title="Resources"
            items={[
              { href: '/help', label: 'Help centre' },
              { href: '/help#community', label: 'Community guidelines' },
              { href: '/help#privacy', label: 'Privacy' },
              { href: '/help#accessibility', label: 'Accessibility' },
            ]}
          />
        </div>
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pb-8 text-caption text-muted sm:px-6">
          <p>© {new Date().getFullYear()} Astrivo. Built for real communities.</p>
          <p>A Universe Where Chats and Voices Meet.</p>
        </div>
      </footer>
    </div>
  );
}

function FooterColumn({
  title,
  items,
}: {
  title: string;
  items: Array<{ href: string; label: string }>;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-caption font-semibold uppercase tracking-wide text-muted">{title}</h2>
      <ul className="flex flex-col gap-1.5">
        {items.map((item) => (
          <li key={`${title}-${item.label}`}>
            <Link href={item.href} className="text-meta text-ink-secondary hover:text-ink hover:underline">
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
