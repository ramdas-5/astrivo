'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Palette,
  Hash,
  ShieldCheck,
  UsersRound,
  UserPlus,
  ShieldAlert,
  FileText,
  BarChart2,
  Plug,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function AdminNav({
  hubId,
  permissions,
  isOwner,
}: {
  hubId: string;
  permissions: {
    manageHub: boolean;
    manageRooms: boolean;
    manageRoles: boolean;
    manageMembers: boolean;
    moderation: boolean;
    audit: boolean;
    invites: boolean;
  };
  isOwner: boolean;
}) {
  const pathname = usePathname();

  const links = [
    { href: `/h/${hubId}/admin`, label: 'Overview', icon: LayoutDashboard, show: true, exact: true },
    { href: `/h/${hubId}/admin/appearance`, label: 'Appearance', icon: Palette, show: permissions.manageHub },
    { href: `/h/${hubId}/admin/rooms`, label: 'Rooms & Categories', icon: Hash, show: permissions.manageRooms },
    { href: `/h/${hubId}/admin/roles`, label: 'Roles & Permissions', icon: ShieldCheck, show: permissions.manageRoles },
    { href: `/h/${hubId}/admin/members`, label: 'Members', icon: UsersRound, show: permissions.manageMembers },
    { href: `/h/${hubId}/admin/invites`, label: 'Invitations', icon: UserPlus, show: permissions.invites },
    { href: `/h/${hubId}/admin/moderation`, label: 'Moderation Queue', icon: ShieldAlert, show: permissions.moderation },
    { href: `/h/${hubId}/admin/audit`, label: 'Audit Logs', icon: FileText, show: permissions.audit },
    { href: `/h/${hubId}/admin/analytics`, label: 'Analytics', icon: BarChart2, show: permissions.manageHub },
    { href: `/h/${hubId}/admin/integrations`, label: 'Integrations', icon: Plug, show: isOwner },
  ];

  return (
    <nav
      aria-label="Hub administration navigation"
      className="flex shrink-0 flex-row gap-1 overflow-x-auto pb-2 md:w-60 md:flex-col md:pb-0"
    >
      {links
        .filter((item) => item.show)
        .map((item) => {
          const Icon = item.icon;
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex items-center gap-2.5 whitespace-nowrap rounded-sm px-3 py-2 text-meta transition-colors',
                active
                  ? 'bg-raised font-medium text-ink shadow-pressed'
                  : 'text-ink-secondary hover:bg-hover hover:text-ink',
              )}
            >
              <Icon className="size-4 shrink-0 text-accent" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
    </nav>
  );
}
