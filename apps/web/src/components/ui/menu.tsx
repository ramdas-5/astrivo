'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';

export type DropdownSide = 'bottom' | 'top' | 'right' | 'left';

const panelSide: Record<DropdownSide, string> = {
  bottom: 'top-full mt-1',
  top: 'bottom-full mb-1',
  right: 'bottom-0 left-full ml-2',
  left: 'bottom-0 right-full mr-2',
};

export function DropdownMenu({
  label,
  children,
  align = 'end',
  side = 'bottom',
  triggerContent,
  className,
}: {
  label: string;
  children: (close: () => void) => ReactNode;
  align?: 'start' | 'end';
  /** Which edge of the trigger the panel opens from. Use `right`/`left` in narrow rails. */
  side?: DropdownSide;
  triggerContent?: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const wasOpenRef = useRef(false);

  const handleClose = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    if (wasOpenRef.current && !open) {
      triggerRef.current?.focus();
    }
    wasOpenRef.current = open;
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handlePointer = (event: MouseEvent | TouchEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('touchstart', handlePointer);
    document.addEventListener('keydown', handleKey);

    const first = containerRef.current?.querySelector<HTMLElement>('[role="menuitem"]');
    first?.focus();

    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('touchstart', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={cn('relative inline-flex', className)}>
      <Button
        ref={triggerRef}
        variant="quiet"
        size="icon"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={label}
        onClick={() => setOpen((value) => !value)}
      >
        {triggerContent ?? <MoreHorizontal className="size-4" aria-hidden="true" />}
      </Button>
      {open ? (
        <div
          id={panelId}
          role="menu"
          aria-label={label}
          className={cn(
            'scroll-contained absolute z-40 w-max min-w-48 max-w-[min(18rem,calc(100dvw-1.5rem))] max-h-[min(24rem,calc(100dvh-1.5rem))] animate-[fade_150ms_ease-out] rounded-sm border border-line/45 bg-surface p-1 shadow-overlay',
            align === 'end' ? 'right-0' : 'left-0',
            panelSide[side],
          )}
        >
          {children(handleClose)}
        </div>
      ) : null}
    </div>
  );
}

export function MenuItem({
  children,
  onClick,
  danger = false,
  disabled = false,
}: {
  children: ReactNode;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-2 rounded-xs px-3 py-2 text-left text-meta transition-colors duration-[220ms] hover:bg-hover focus-visible:bg-hover disabled:opacity-60',
        danger ? 'text-danger' : 'text-ink',
      )}
    >
      {children}
    </button>
  );
}

export function MenuSeparator() {
  return <hr className="my-1 border-line/30" />;
}

export function MenuLink({
  href,
  children,
  danger = false,
}: {
  href: string;
  children: ReactNode;
  danger?: boolean;
}) {
  return (
    <Link
      href={href}
      role="menuitem"
      className={cn(
        'flex w-full items-center gap-2 rounded-xs px-3 py-2 text-left text-meta transition-colors duration-[220ms] hover:bg-hover focus-visible:bg-hover',
        danger ? 'text-danger' : 'text-ink',
      )}
    >
      {children}
    </Link>
  );
}
