import { cn, initials } from '@/lib/utils';

export function Avatar({
  name,
  color,
  size = 'md',
  className,
}: {
  name: string;
  color?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const sizes = {
    xs: 'size-6 text-[10px]',
    sm: 'size-8 text-caption',
    md: 'size-10 text-meta',
    lg: 'size-12 text-body',
    xl: 'size-20 text-page',
  } as const;

  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid shrink-0 place-items-center rounded-pill border bg-surface font-semibold text-ink',
        sizes[size],
        className,
      )}
      style={color ? { borderColor: color } : undefined}
      title={name}
    >
      {initials(name)}
    </span>
  );
}
