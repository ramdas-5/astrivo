import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { cn } from '@/lib/utils';
import { Spinner } from './spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'destructive' | 'link';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

const base =
  'inline-flex items-center justify-center gap-2 font-medium transition-[background-color,box-shadow,color,opacity,transform] duration-[220ms] select-none whitespace-nowrap disabled:opacity-60 disabled:pointer-events-none';

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-on-accent shadow-raised hover:brightness-[1.06] active:brightness-[0.96] active:shadow-pressed',
  secondary:
    'bg-surface text-ink border border-line/45 shadow-raised hover:bg-hover active:bg-active active:shadow-pressed',
  quiet:
    'text-ink-secondary hover:bg-surface hover:text-ink active:bg-hover active:text-ink',
  destructive:
    'bg-danger/15 text-danger border border-danger/50 hover:bg-danger/25 active:shadow-pressed',
  link: 'text-ink underline decoration-line/70 underline-offset-4 hover:decoration-ink px-0',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 rounded-xs px-3 text-meta',
  md: 'h-10 rounded-sm px-4 text-meta',
  lg: 'h-12 rounded-md px-6 text-body',
  icon: 'size-10 rounded-sm',
};

export function buttonClass(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
): string {
  return cn(base, variants[variant], sizes[size], className);
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  loadingLabel?: string;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  loadingLabel = 'Working…',
  leadingIcon,
  trailingIcon,
  className,
  children,
  disabled,
  type = 'button',
  ref,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      ref={ref}
      type={type}
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading ? <Spinner className="size-4" /> : leadingIcon}
      <span className={cn(loading && 'sr-only')}>{children}</span>
      {loading ? <span aria-hidden="false">{loadingLabel}</span> : trailingIcon}
    </button>
  );
}

export function SpinnerButtonContent({
  loading,
  children,
  loadingLabel,
}: {
  loading: boolean;
  children: ReactNode;
  loadingLabel?: string;
}) {
  return loading ? (
    <span className="inline-flex items-center gap-2">
      <Spinner className="size-4" />
      {loadingLabel ?? 'Working…'}
    </span>
  ) : (
    <>{children}</>
  );
}
