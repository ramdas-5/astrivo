'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  ChevronDown,
  Hash,
  LayoutDashboard,
  Menu,
  Plus,
  Settings,
  Shield,
  UserPlus,
  UsersRound,
  Volume2,
  X,
} from 'lucide-react';
import type { CategoryDto } from '@astrivo/contracts';
import { cn } from '@/lib/utils';
import { Badge, CountBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface HubSidebarProps {
  hub: { id: string; name: string; description: string | null; visibility: 'private' | 'public' };
  categories: CategoryDto[];
  memberCount: number;
  permissions: {
    invite: boolean;
    manageHub: boolean;
    manageRooms: boolean;
    manageRoles: boolean;
    manageMembers: boolean;
    viewMembers: boolean;
    viewAudit: boolean;
    viewModeration: boolean;
    viewReports: boolean;
  };
}

export function HubSidebar({ hub, categories, memberCount, permissions }: HubSidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const toggleCategory = (id: string) => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const content = (
    <>
      <div className="flex flex-col gap-2 border-b border-line/30 px-3 py-3">
        <Link
          href={`/h/${hub.id}`}
          className="flex items-start justify-between gap-2 rounded-sm p-1 hover:bg-surface"
        >
          <span className="min-w-0">
            <span className="block truncate text-body-strong font-semibold">{hub.name}</span>
            <span className="mt-0.5 flex items-center gap-2 text-caption text-muted">
              <UsersRound className="size-3.5" aria-hidden="true" />
              {memberCount} {memberCount === 1 ? 'member' : 'members'}
              <Badge tone={hub.visibility === 'public' ? 'success' : 'neutral'}>
                {hub.visibility === 'public' ? 'Public' : 'Private'}
              </Badge>
            </span>
          </span>
        </Link>
        {hub.description ? (
          <p className="line-clamp-2 px-1 text-caption text-muted">{hub.description}</p>
        ) : null}
      </div>

      <nav aria-label={`${hub.name} rooms`} className="scroll-contained flex-1 px-2 py-3">
        <Link
          href={`/h/${hub.id}`}
          className={cn(
            'flex items-center gap-2 rounded-sm px-2 py-1.5 text-meta transition-colors hover:bg-hover',
            pathname === `/h/${hub.id}` ? 'bg-active text-ink' : 'text-ink-secondary',
          )}
        >
          <LayoutDashboard className="size-4" aria-hidden="true" />
          Hub home
        </Link>

        <div className="mt-4 flex flex-col gap-4">
          {categories.map((category) => {
            const isCollapsed = collapsed.has(category.id);
            return (
              <section key={category.id} aria-label={category.name}>
                <div className="flex items-center justify-between gap-1 px-1">
                  <button
                    type="button"
                    onClick={() => toggleCategory(category.id)}
                    aria-expanded={!isCollapsed}
                    className="flex flex-1 items-center gap-1 py-1 text-caption font-semibold uppercase tracking-wide text-muted hover:text-ink"
                  >
                    <ChevronDown
                      className={cn('size-3.5 transition-transform', isCollapsed && '-rotate-90')}
                      aria-hidden="true"
                    />
                    <span className="truncate">{category.name}</span>
                  </button>
                  {permissions.manageRooms ? (
                    <Link
                      href={`/h/${hub.id}/admin/rooms?category=${category.id}`}
                      className="rounded-xs p-1 text-muted hover:bg-hover hover:text-ink"
                      aria-label={`Manage ${category.name} rooms`}
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                    </Link>
                  ) : null}
                </div>

                {!isCollapsed ? (
                  <ul className="mt-1 flex flex-col gap-0.5">
                    {category.rooms.length === 0 ? (
                      <li className="px-3 py-1 text-caption text-muted">No rooms yet</li>
                    ) : null}
                    {category.rooms.map((room) => {
                      const href =
                        room.kind === 'voice'
                          ? `/h/${hub.id}/voice/${room.id}`
                          : `/h/${hub.id}/r/${room.id}`;
                      const active = pathname === href;
                      const unread = room.unreadCount ?? 0;
                      return (
                        <li key={room.id}>
                          <Link
                            href={href}
                            aria-current={active ? 'page' : undefined}
                            className={cn(
                              'flex items-center gap-2 rounded-sm px-2 py-1.5 text-meta transition-colors',
                              active
                                ? 'bg-active text-ink'
                                : unread > 0
                                  ? 'font-medium text-ink hover:bg-hover'
                                  : 'text-ink-secondary hover:bg-hover hover:text-ink',
                            )}
                          >
                            {room.kind === 'voice' ? (
                              <Volume2 className="size-4 shrink-0 text-muted" aria-hidden="true" />
                            ) : (
                              <Hash className="size-4 shrink-0 text-muted" aria-hidden="true" />
                            )}
                            <span className="min-w-0 flex-1 truncate">{room.name}</span>
                            {unread > 0 ? <CountBadge count={unread} label="unread messages" /> : null}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </section>
            );
          })}
        </div>
      </nav>

      <div className="flex flex-col gap-0.5 border-t border-line/30 px-2 py-3">
        {permissions.viewMembers ? (
          <SideLink href={`/h/${hub.id}/members`} icon={<UsersRound className="size-4" />} label="Members" active={pathname.endsWith('/members')} />
        ) : null}
        {permissions.invite ? (
          <SideLink href={`/h/${hub.id}/invites`} icon={<UserPlus className="size-4" />} label="Invites" active={pathname.endsWith('/invites')} />
        ) : null}
        {permissions.viewReports ? (
          <SideLink href={`/h/${hub.id}/admin/moderation`} icon={<Shield className="size-4" />} label="Moderation" active={pathname.endsWith('/moderation')} />
        ) : null}
        {permissions.manageHub ||
        permissions.manageRooms ||
        permissions.manageRoles ||
        permissions.manageMembers ||
        permissions.viewAudit ? (
          <SideLink
            href={`/h/${hub.id}/admin`}
            icon={<Settings className="size-4" />}
            label="Hub settings"
            active={pathname.startsWith(`/h/${hub.id}/admin`)}
          />
        ) : null}
        <Link
          href={`/search?hubId=${hub.id}`}
          className="mt-1 rounded-sm px-2 py-1.5 text-caption text-muted hover:bg-hover hover:text-ink"
        >
          Search this Hub
        </Link>
      </div>
    </>
  );

  return (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-line/30 bg-sidebar px-3 py-2 md:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-xs border border-line/40 bg-surface text-caption font-semibold">
            {hub.name.slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate text-meta font-semibold">{hub.name}</p>
            <p className="text-caption text-muted">
              {memberCount} {memberCount === 1 ? 'member' : 'members'}
            </p>
          </div>
        </div>
        <Button
          variant="quiet"
          size="sm"
          onClick={() => setMobileOpen(true)}
          aria-expanded={mobileOpen}
          aria-label="Open rooms"
        >
          <Menu className="size-4" aria-hidden="true" /> Rooms
        </Button>
      </div>

      <aside className="hidden w-[264px] shrink-0 flex-col border-r border-line/25 bg-sidebar md:flex">
        {content}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-overlay"
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${hub.name} navigation`}
            className="absolute inset-y-0 left-0 flex w-[86%] max-w-xs flex-col border-r border-line/40 bg-sidebar shadow-overlay"
            onKeyDown={(event) => {
              if (event.key === 'Escape') setMobileOpen(false);
            }}
          >
            <div className="flex items-center justify-end px-2 pt-2">
              <Button
                variant="quiet"
                size="icon"
                onClick={() => setMobileOpen(false)}
                aria-label="Close rooms"
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </div>
            <div onClick={() => setMobileOpen(false)} className="flex min-h-0 flex-1 flex-col">
              {content}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function SideLink({
  href,
  icon,
  label,
  active,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex items-center gap-2 rounded-sm px-2 py-1.5 text-meta transition-colors',
        active ? 'bg-active text-ink' : 'text-ink-secondary hover:bg-hover hover:text-ink',
      )}
    >
      {icon}
      {label}
    </Link>
  );
}
