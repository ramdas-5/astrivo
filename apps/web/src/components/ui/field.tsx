'use client';

import {
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';

const controlBase =
  'w-full rounded-sm border bg-canvas/60 px-3 text-ink placeholder:text-muted transition-[border-color,box-shadow,background-color] duration-[220ms] hover:border-line focus-visible:border-focus disabled:opacity-60 disabled:cursor-not-allowed';

export function Label({
  htmlFor,
  children,
  hint,
  required,
}: {
  htmlFor: string;
  children: ReactNode;
  hint?: string;
  required?: boolean;
}) {
  return (
    <span className="flex flex-wrap items-baseline justify-between gap-2">
      <label htmlFor={htmlFor} className="text-meta font-medium text-ink">
        {children}
        {required ? (
          <span className="ml-1 text-danger" aria-hidden="true">
            *
          </span>
        ) : null}
        {required ? <span className="sr-only"> (required)</span> : null}
      </label>
      {hint ? (
        <span id={`${htmlFor}-hint`} className="text-caption text-muted">
          {hint}
        </span>
      ) : null}
    </span>
  );
}

export interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
  id?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
}

export function Field({
  label,
  hint,
  error,
  id: explicitId,
  leading,
  trailing,
  className,
  required,
  ...rest
}: FieldProps) {
  const generatedId = useId();
  const id = explicitId ?? `field-${generatedId}`;
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} hint={hint} required={required}>
        {label}
      </Label>
      <span className="relative flex items-center">
        {leading ? (
          <span className="pointer-events-none absolute left-3 text-muted">{leading}</span>
        ) : null}
        <input
          {...rest}
          id={id}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn(
            controlBase,
            'h-11',
            Boolean(leading) && 'pl-10',
            Boolean(trailing) && 'pr-11',
            error ? 'border-danger' : 'border-line/45',
            className,
          )}
        />
        {trailing ? <span className="absolute right-2 flex items-center">{trailing}</span> : null}
      </span>
      <FieldMessage id={`${id}-error`} error={error} />
    </div>
  );
}

export interface PasswordFieldProps extends Omit<FieldProps, 'type'> {}

export function PasswordField(props: PasswordFieldProps) {
  const [show, setShow] = useState(false);

  return (
    <Field
      {...props}
      type={show ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          className="text-muted hover:text-ink p-1"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      }
    />
  );
}

export interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string;
  id?: string;
}

export function TextAreaField({
  label,
  hint,
  error,
  id: explicitId,
  className,
  required,
  ...rest
}: TextAreaFieldProps) {
  const generatedId = useId();
  const id = explicitId ?? `textarea-${generatedId}`;
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} hint={hint} required={required}>
        {label}
      </Label>
      <textarea
        {...rest}
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={cn(
          controlBase,
          'min-h-24 py-3 leading-relaxed',
          error ? 'border-danger' : 'border-line/45',
          className,
        )}
      />
      <FieldMessage id={`${id}-error`} error={error} />
    </div>
  );
}

export interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hint?: string;
  error?: string;
  id?: string;
  options?: Array<{ value: string; label: string }>;
  children?: ReactNode;
}

export function SelectField({
  label,
  hint,
  error,
  id: explicitId,
  className,
  required,
  options,
  children,
  ...rest
}: SelectFieldProps) {
  const generatedId = useId();
  const id = explicitId ?? `select-${generatedId}`;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} hint={hint} required={required}>
        {label}
      </Label>
      <select
        {...rest}
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={cn(
          controlBase,
          'h-11 border-line/45 pr-8',
          error && 'border-danger',
          className,
        )}
      >
        {options
          ? options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))
          : children}
      </select>
      <FieldMessage id={`${id}-error`} error={error} />
    </div>
  );
}

export function FieldMessage({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={id} role="alert" className="text-caption text-danger">
      {error}
    </p>
  );
}

export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="rounded-sm border border-danger/50 bg-danger/10 px-3 py-2 text-meta text-danger"
    >
      {message}
    </div>
  );
}

export function FormNotice({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-sm border border-line/40 bg-surface px-3 py-2 text-meta text-ink-secondary">
      {children}
    </div>
  );
}

