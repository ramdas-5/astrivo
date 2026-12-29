'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Home, LogOut, Menu as MenuIcon, Plus, Search, X } from 'lucide-react';
import type { HubSummaryDto, MeDto } from '@astrivo/contracts';
import { apiFetch } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { BrandMark, Wordmark } from '@/components/brand';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DropdownMenu, MenuItem, MenuLink, MenuSeparator } from '@/components/ui/menu';
import { useToast } from '@/components/ui/toast';
import { useRealtime } from '@/components/realtime/realtime-provider';

export interface ShellProps {
  me: MeDto;
  hubs: HubSummaryDto[];
  children: ReactNode;
}

export function AppShell({ me, hubs, children }: ShellProps) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const activeHubId = pathname.match(/^\/h\/([^/]+)/)?.[1] ?? null;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-canvas md:flex-row">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="flex items-center justify-between gap-3 border-b border-line/30 bg-surface px-3 py-2 md:hidden">
        <Link href="/home" className="flex items-center gap-2" aria-label="Astrivo home">
          <BrandMark size={22} className="text-accent" />
          <span className="text-body-strong font-semibold">Astrivo</span>
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation"
          aria-expanded={drawerOpen}
          className="grid size-10 place-items-center rounded-sm text-ink-secondary hover:bg-hover hover:text-ink"
        >
          <MenuIcon className="size-5" aria-hidden="true" />
        </button>
      </div>

      <aside className="hidden w-[72px] shrink-0 flex-col items-center gap-3 border-r border-line/30 bg-rail py-3 md:flex">
        <Link
          href="/home"
          className="grid size-12 place-items-center rounded-md text-accent transition-colors hover:bg-surface"
          aria-label="Astrivo home"
        >
          <BrandMark size={28} />
        </Link>
        <nav aria-label="Hubs" className="flex min-h-0 w-full flex-1 flex-col items-center gap-2 overflow-y-auto">
          {hubs.map((hub) => (
            <Link
              key={hub.id}
              href={`/h/${hub.id}`}
              aria-label={`${hub.name}${hub.roleName ? `, your role ${hub.roleName}` : ''}`}
              aria-current={activeHubId === hub.id ? 'page' : undefined}
              className={cn(
                'group relative grid size-11 place-items-center rounded-md border text-meta font-semibold transition-colors duration-200 hover:bg-hover',
                activeHubId === hub.id
                  ? 'border-accent/40 bg-accent/10 text-accent shadow-pressed'
                  : 'border-line/30 bg-surface text-ink-secondary hover:text-ink',
              )}
              title={hub.name}
            >
              {hub.name.slice(0, 2).toUpperCase()}
              <span className="sr-only">{hub.name}</span>
            </Link>
          ))}
          <Link
            href="/hubs/new"
            className="grid size-11 place-items-center rounded-md border border-dashed border-line/50 text-ink-secondary transition-colors hover:bg-surface hover:text-accent"
            aria-label="Create a Hub"
            title="Create a Hub"
          >
            <Plus className="size-5" aria-hidden="true" />
          </Link>
        </nav>
        <div className="flex flex-col items-center gap-1">
          <RailIcon
            href="/search"
            label="Search Hubs and people"
            icon={<Search className="size-5" />}
            active={pathname === '/search' || pathname.startsWith('/search/')}
          />
          <RailIcon href="/home" label="Home" icon={<Home className="size-5" />} active={pathname === '/home'} />
          <DropdownMenu
            label="Your account"
            side="right"
            triggerContent={<Avatar name={me.displayName} color={me.color} size="sm" />}
          >
            {(close) => <AccountMenuItems me={me} close={close} />}
          </DropdownMenu>
        </div>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <ConnectionBanner />
        {children}
      </div>

      {drawerOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-overlay"
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="absolute inset-y-0 left-0 flex w-[84%] max-w-xs flex-col border-r border-line/40 bg-surface p-4 shadow-overlay"
            onKeyDown={(event) => {
              if (event.key === 'Escape') setDrawerOpen(false);
            }}
          >
            <div className="flex items-center justify-between">
              <Wordmark />
              <Button variant="quiet" size="icon" onClick={() => setDrawerOpen(false)} aria-label="Close navigation">
                <X className="size-5" aria-hidden="true" />
              </Button>
            </div>

            <nav aria-label="Your Hubs" className="scroll-contained mt-4 min-h-0 flex-1">
              <p className="px-2 text-caption uppercase tracking-wide text-muted">Hubs</p>
              <ul className="mt-2 flex flex-col gap-1">
                {hubs.map((hub) => (
                  <li key={hub.id}>
                    <Link
                      href={`/h/${hub.id}`}
                      onClick={() => setDrawerOpen(false)}
                      className={cn(
                        'flex items-center gap-3 rounded-sm px-2 py-2 text-meta hover:bg-hover',
                        activeHubId === hub.id
                          ? 'bg-accent/10 font-medium text-accent'
                          : 'text-ink-secondary',
                      )}
                    >
                      <span className="grid size-8 place-items-center rounded-xs border border-accent/20 bg-accent/10 text-caption font-semibold text-accent">
                        {hub.name.slice(0, 2).toUpperCase()}
                      </span>
                      <span className="truncate">{hub.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href="/hubs/new"
                onClick={() => setDrawerOpen(false)}
                className="mt-2 flex items-center gap-2 rounded-sm px-2 py-2 text-meta text-ink-secondary hover:bg-hover hover:text-ink"
              >
                <Plus className="size-4" aria-hidden="true" /> Create a Hub
              </Link>
              <Link
                href="/search"
                onClick={() => setDrawerOpen(false)}
                className="mt-1 flex items-center gap-2 rounded-sm px-2 py-2 text-meta text-ink-secondary hover:bg-hover hover:text-ink"
              >
                <Search className="size-4" aria-hidden="true" /> Search Hubs and people
              </Link>

              <hr className="my-3 border-line/30" />
              <p className="px-2 text-caption uppercase tracking-wide text-muted">Account</p>
              <ul className="mt-2 flex flex-col gap-1 text-meta">
                <MobileLink href="/home" icon={<Home className="size-4" />} label="Home" close={() => setDrawerOpen(false)} />
                <MobileLink href="/settings/profile" icon={<Avatar name={me.displayName} color={me.color} size="sm" />} label="Profile settings" close={() => setDrawerOpen(false)} />
                <MobileLink href="/settings/account" icon={<Avatar name={me.displayName} color={me.color} size="sm" />} label="Account settings" close={() => setDrawerOpen(false)} />
              </ul>
            </nav>

            <div className="hairline-top mt-3 flex items-center justify-between gap-3 pt-3">
              <div className="flex min-w-0 items-center gap-2">
                <Avatar name={me.displayName} color={me.color} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-meta font-medium">{me.displayName}</p>
                  <p className="truncate text-caption text-muted">@{me.username}</p>
                </div>
              </div>
              <SignOutButton />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function RailIcon({
  href,
  label,
  icon,
  active,
}: {
  href: string;
  label: string;
  icon: ReactNode;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'relative grid size-10 place-items-center rounded-sm transition-colors duration-200 hover:bg-surface hover:text-ink',
        active ? 'bg-surface text-accent shadow-pressed' : 'text-ink-secondary',
      )}
      title={label}
    >
      {icon}
    </Link>
  );
}

function MobileLink({
  href,
  icon,
  label,
  close,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  close: () => void;
}) {
  return (
    <li>
      <Link
        href={href}
        onClick={close}
        className="flex items-center gap-2 rounded-sm px-2 py-2 text-ink-secondary hover:bg-hover hover:text-ink"
      >
        {icon}
        {label}
      </Link>
    </li>
  );
}

export function AccountMenuItems({ me, close }: { me: MeDto; close: () => void }) {
  return (
    <>
      <div className="px-3 py-2">
        <p className="truncate text-meta font-medium">{me.displayName}</p>
        <p className="truncate text-caption text-muted">@{me.username}</p>
      </div>
      <MenuSeparator />
      <MenuLink href="/settings/profile">Profile settings</MenuLink>
      <MenuLink href="/settings/account">Account settings</MenuLink>
      <MenuSeparator />
      <SignOutMenuItem />
    </>
  );
}

export function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  return (
    <Button
      variant="quiet"
      size="sm"
      loading={loading}
      aria-label="Sign out"
      onClick={async () => {
        setLoading(true);
        try {
          await apiFetch('/auth/logout', { method: 'POST' });
          router.push('/');
          router.refresh();
        } catch {
          toast.error('Could not sign out. Check your connection and try again.');
          setLoading(false);
        }
      }}
      className={className}
    >
      <LogOut className="size-4" aria-hidden="true" />
      <span className="hidden sm:inline">Sign out</span>
    </Button>
  );
}

function SignOutMenuItem() {
  const router = useRouter();
  const toast = useToast();
  return (
    <MenuItem
      danger
      onClick={async () => {
        try {
          await apiFetch('/auth/logout', { method: 'POST' });
          router.push('/');
          router.refresh();
        } catch {
          toast.error('Could not sign out. Check your connection and try again.');
        }
      }}
    >
      <LogOut className="size-4" aria-hidden="true" /> Sign out
    </MenuItem>
  );
}

function ConnectionBanner() {
  const { status } = useRealtime();
  if (status === 'online') return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 border-b border-warning/40 bg-warning/10 px-4 py-1.5 text-caption text-warning"
    >
      {status === 'connecting'
        ? 'Connecting to the realtime gateway…'
        : status === 'reconnecting'
          ? 'Reconnecting — new messages will catch up automatically.'
          : 'Offline. Sending is disabled until the gateway reconnects.'}
    </div>
  );
}
