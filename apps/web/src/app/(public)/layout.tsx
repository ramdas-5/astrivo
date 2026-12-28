import Link from 'next/link';
import type { ReactNode } from 'react';
import { BrandMark, Wordmark } from '@/components/brand';
import { buttonClass } from '@/components/ui/button';
import { optionalSession } from '@/lib/session';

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
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex flex-col gap-2">
            <Wordmark />
            <p className="max-w-xs text-caption text-muted">
              Persistent conversations and live voices for communities that would rather stay in
              touch than keep up.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-caption text-muted">
            <p>© {new Date().getFullYear()} Astrivo.</p>
            <p>A Universe Where Chats and Voices Meet.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
