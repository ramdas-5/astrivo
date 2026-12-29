import { cn } from '@/lib/utils';

/**
 * Astrivo's original mark: an orbit of signal arcs with a pressed core.
 * Never reuse third-party logos or imagery.
 */
export function BrandMark({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role="img"
      aria-label="Astrivo"
      className={cn('shrink-0', className)}
      fill="none"
    >
      <circle cx="16" cy="16" r="3.1" fill="currentColor" />
      <ellipse
        cx="16"
        cy="16"
        rx="13"
        ry="6.2"
        transform="rotate(-24 16 16)"
        stroke="currentColor"
        strokeWidth="1.7"
        opacity="0.95"
      />
      <ellipse
        cx="16"
        cy="16"
        rx="13"
        ry="6.2"
        transform="rotate(38 16 16)"
        stroke="currentColor"
        strokeWidth="1.2"
        opacity="0.55"
      />
      <circle cx="27.2" cy="10.4" r="1.8" fill="currentColor" />
      <circle cx="6.1" cy="22.7" r="1.4" fill="currentColor" opacity="0.7" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-baseline gap-1.5', className)}>
      <BrandMark size={22} className="translate-y-0.5" />
      <span className="text-section font-semibold tracking-tight">Astrivo</span>
    </span>
  );
}

export function BrandLockup({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <span className="grid size-10 place-items-center rounded-md border border-accent/20 bg-accent/10 text-accent">
        <BrandMark size={24} />
      </span>
      <span className="leading-tight">
        <span className="block text-body-strong font-semibold">Astrivo</span>
        <span className="block text-caption text-muted">Chats and voices, together</span>
      </span>
    </div>
  );
}
