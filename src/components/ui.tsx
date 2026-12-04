import type { ReactNode } from 'react';

export function Badge({ children, tone = 'dim', mono = false }: { children: ReactNode; tone?: 'teal' | 'amber' | 'coral' | 'dim'; mono?: boolean }) {
  const tones = {
    teal: 'bg-teal/10 text-teal border-teal/30',
    amber: 'bg-amber/10 text-amber border-amber/30',
    coral: 'bg-coral/10 text-coral border-coral/30',
    dim: 'bg-navy-600 text-ink-dim border-navy-500',
  };
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[0.6875rem] font-medium tracking-wide ${tones[tone]} ${mono ? 'mono' : ''}`}
    >
      {children}
    </span>
  );
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-lg border border-navy-500 bg-navy-700 ${className}`}>{children}</div>;
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  disabled,
  className = '',
  type = 'button',
  title,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  className?: string;
  type?: 'button' | 'submit';
  title?: string;
}) {
  const variants = {
    primary: 'bg-teal text-navy-900 hover:bg-teal-soft disabled:bg-navy-600 disabled:text-ink-faint',
    secondary: 'border border-navy-500 text-ink hover:border-navy-400 hover:bg-navy-600 disabled:opacity-40',
    ghost: 'text-ink-dim hover:text-ink hover:bg-navy-600',
    danger: 'border border-coral/40 text-coral hover:bg-coral/10',
  };
  return (
    <button
      type={type}
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  required,
  hint,
  children,
  error,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
  error?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-ink">
        {label}
        {required && <span className="text-coral"> *</span>}
      </label>
      {hint && <p className="text-xs text-ink-faint">{hint}</p>}
      {children}
      {error && <p className="text-xs text-coral">{error}</p>}
    </div>
  );
}

export function StatusPill({ text, tone }: { text: string; tone: 'teal' | 'amber' | 'coral' | 'dim' }) {
  const tones = {
    teal: 'bg-teal/10 text-teal border-teal/30',
    amber: 'bg-amber/10 text-amber border-amber/30',
    coral: 'bg-coral/10 text-coral border-coral/30',
    dim: 'bg-navy-600 text-ink-dim border-navy-500',
  };
  return <span className={`mono inline-block rounded border px-2 py-0.5 ${tones[tone]}`}>{text}</span>;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-navy-500 bg-navy-700/40 px-6 py-14 text-center">
      <p className="font-display text-base font-semibold text-ink">{title}</p>
      <p className="mt-1.5 max-w-md text-sm text-ink-dim">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
