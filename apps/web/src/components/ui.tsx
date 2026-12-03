'use client';
import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';

const control =
  'block w-full rounded-md border border-line bg-surface px-3 py-2 text-ink placeholder:text-ink-soft/60 ' +
  'focus-visible:border-signal disabled:bg-paper disabled:text-ink-soft aria-[invalid=true]:border-danger';

export function Field({
  label,
  hint,
  error,
  optional,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  optional?: string;
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode;
}) {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div>
      <label htmlFor={id} className="mb-1 block font-medium">
        {label}
        {optional && <span className="ms-1 font-normal text-ink-soft">({optional})</span>}
      </label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': error || hint ? noteId : undefined })}
      {(error || hint) && (
        <p id={noteId} className={`mt-1 text-sm ${error ? 'text-danger' : 'text-ink-soft'}`}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${control} ${props.className ?? ''}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${control} ${props.className ?? ''}`} />;
}

export function Button({
  variant = 'primary',
  busy,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'quiet' | 'danger'; busy?: boolean }) {
  const styles = {
    primary: 'bg-signal text-white hover:bg-signal-deep',
    quiet: 'border border-line bg-surface text-ink hover:bg-paper',
    danger: 'border border-danger/40 bg-surface text-danger hover:bg-danger-tint',
  }[variant];
  return (
    <button
      {...props}
      disabled={props.disabled || busy}
      aria-busy={busy}
      className={`inline-flex items-center justify-center rounded-md px-4 py-2 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${styles} ${props.className ?? ''}`}
    >
      {children}
    </button>
  );
}

export function Notice({ tone, children }: { tone: 'error' | 'success' | 'attention'; children: ReactNode }) {
  const styles = {
    error: 'border-danger/30 bg-danger-tint text-danger',
    success: 'border-signal/30 bg-signal-tint text-signal-deep',
    attention: 'border-hivis/50 bg-hivis-tint text-ink',
  }[tone];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-md border px-3 py-2 ${styles}`}>
      {children}
    </div>
  );
}
