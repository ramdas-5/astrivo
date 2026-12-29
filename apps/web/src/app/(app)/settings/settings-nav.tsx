'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  User,
  KeyRound,
  Sliders,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/settings/profile', label: 'Profile', icon: User },
  { href: '/settings/account', label: 'Account', icon: Sliders },
  { href: '/settings/password', label: 'Password', icon: KeyRound },
];

export function SettingsNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Settings navigation" className="flex shrink-0 flex-row gap-1 overflow-x-auto pb-2 md:w-56 md:flex-col md:pb-0">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex items-center gap-2.5 whitespace-nowrap rounded-sm px-3 py-2 text-meta transition-colors',
              active
                ? 'bg-accent/10 font-medium text-accent shadow-pressed'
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
