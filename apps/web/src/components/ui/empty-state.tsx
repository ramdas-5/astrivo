import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-10 text-center',
        className,
      )}
    >
      {icon ? (
        <span className="grid size-12 place-items-center rounded-md border border-line/40 bg-surface text-ink-secondary shadow-raised">
          {icon}
        </span>
      ) : null}
      <h2 className="text-section font-semibold">{title}</h2>
      {description ? <p className="text-meta text-muted">{description}</p> : null}
      {action ? <div className="pt-2">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('block animate-pulse rounded-sm bg-surface/80', className)}
    />
  );
}

export function InlineAlert({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  children: ReactNode;
}) {
  const tones = {
    info: 'border-line/45 bg-surface text-ink-secondary',
    success: 'border-success/50 bg-success/10 text-success',
    warning: 'border-warning/50 bg-warning/10 text-warning',
    danger: 'border-danger/50 bg-danger/10 text-danger',
  } as const;
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('rounded-sm border px-3 py-2 text-meta', tones[tone])}>
      {title ? <p className="font-semibold text-ink">{title}</p> : null}
      <div className="text-meta">{children}</div>
    </div>
  );
}
