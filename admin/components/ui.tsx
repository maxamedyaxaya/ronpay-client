'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Loader2, X, type LucideIcon } from 'lucide-react';

import { errorText } from '@/lib/errors';
import { TIER_BG, TIER_NAMES } from '@/lib/labels';
import type { TierKey } from '@/lib/types';

export const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ---------------------------------------------------------------- Buttons

type Variant = 'primary' | 'secondary' | 'success' | 'danger' | 'ghost';
const variants: Record<Variant, string> = {
  primary: 'bg-primary text-white hover:brightness-110',
  secondary: 'border border-border bg-surface text-ink hover:border-muted/50',
  success: 'bg-success/90 text-bg hover:bg-success',
  danger: 'border border-danger/40 bg-danger/10 text-danger hover:bg-danger/20',
  ghost: 'text-blue hover:bg-blue/10',
};

export function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md'; icon?: LucideIcon; loading?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'h-9 px-3 text-[13px]' : 'h-11 px-4 text-sm',
        variants[variant],
        className,
      )}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : Icon ? <Icon className="size-4" aria-hidden /> : null}
      {children}
    </button>
  );
}

// ---------------------------------------------------------------- Layout bits

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn('rounded-3xl border border-border bg-surface', className)}>{children}</section>;
}

export function CardHeader({ title, note, right }: { title: string; note?: string; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
      <div>
        <h2 className="text-[15px] font-bold">{title}</h2>
        {note ? <p className="mt-0.5 text-xs text-muted">{note}</p> : null}
      </div>
      {right}
    </div>
  );
}

export function PageHeader({ title, note, right }: { title: string; note?: string; right?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        {note ? <p className="mt-1 text-sm text-muted">{note}</p> : null}
      </div>
      {right ? <div className="flex flex-wrap items-center gap-2">{right}</div> : null}
    </header>
  );
}

type Tone = 'blue' | 'violet' | 'success' | 'gold' | 'danger' | 'muted';
const toneText: Record<Tone, string> = {
  blue: 'text-blue',
  violet: 'text-violet',
  success: 'text-success',
  gold: 'text-gold',
  danger: 'text-danger',
  muted: 'text-muted',
};
const toneBar: Record<Tone, string> = {
  blue: 'bg-blue',
  violet: 'bg-violet',
  success: 'bg-success',
  gold: 'bg-gold',
  danger: 'bg-danger',
  muted: 'bg-muted',
};

export function Stat({ label, value, note, tone, bar }: { label: string; value: ReactNode; note?: ReactNode; tone?: Tone; bar?: Tone }) {
  return (
    <div className="flex gap-3 rounded-2xl border border-border bg-surface p-4">
      {bar ? <span className={cn('w-1 shrink-0 rounded-full', toneBar[bar])} aria-hidden /> : null}
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        <p className="mt-1 text-2xl font-extrabold tracking-tight">{value}</p>
        {note ? <p className={cn('mt-0.5 text-xs', tone ? toneText[tone] : 'text-muted')}>{note}</p> : null}
      </div>
    </div>
  );
}

const badgeTone: Record<Tone, string> = {
  blue: 'bg-blue/15 text-blue',
  violet: 'bg-violet/20 text-tier-royal',
  success: 'bg-success/15 text-success',
  gold: 'bg-gold/15 text-gold',
  danger: 'bg-danger/15 text-danger',
  muted: 'bg-border text-muted',
};

export function Badge({ tone = 'muted', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cn('inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold', badgeTone[tone])}>{children}</span>;
}

export function Avatar({ initials, className }: { initials: string; className?: string }) {
  return (
    <span className={cn('inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-border text-xs font-bold text-blue', className)} aria-hidden>
      {initials}
    </span>
  );
}

/** Small hexagon in the tier colour, then the tier name. The hexagon is the brand shape (§7). */
export function Tier({ tier }: { tier: TierKey | null }) {
  if (!tier) return <span className="text-muted">—</span>;
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={cn('size-2.5', TIER_BG[tier])} style={{ clipPath: 'polygon(25% 5%,75% 5%,100% 50%,75% 95%,25% 95%,0 50%)' }} aria-hidden />
      {TIER_NAMES[tier]}
    </span>
  );
}

export function SlotBar({ used, total }: { used: number; total: number }) {
  const pct = total ? Math.min(100, (used / total) * 100) : 0;
  return (
    <span className="inline-flex items-center gap-2.5" aria-label={`${used} of ${total} slots used`}>
      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-border">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </span>
      <span className="text-xs font-bold tabular-nums">
        {used} / {total}
      </span>
    </span>
  );
}

// ---------------------------------------------------------------- Forms

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: string; error?: string; children: ReactNode; htmlFor: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-xs font-semibold text-ink/90">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

const inputBox =
  'w-full rounded-xl border border-border bg-bg px-3.5 text-sm text-ink placeholder:text-muted/70 outline-none transition focus:border-blue focus:ring-2 focus:ring-blue/25 disabled:opacity-60';

export function TextInput({
  label,
  hint,
  error,
  prefix,
  suffix,
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string; error?: string; prefix?: string; suffix?: string }) {
  const id = useId();
  const input = (
    <div className="relative">
      {prefix ? <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm text-muted">{prefix}</span> : null}
      <input id={id} {...rest} aria-invalid={!!error || undefined} className={cn(inputBox, 'h-11', prefix && 'pl-7', suffix && 'pr-14', className)} />
      {suffix ? <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-xs text-muted">{suffix}</span> : null}
    </div>
  );
  return label ? (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      {input}
    </Field>
  ) : (
    input
  );
}

export function TextArea({ label, hint, error, className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string; error?: string }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      <textarea id={id} rows={3} {...rest} aria-invalid={!!error || undefined} className={cn(inputBox, 'resize-y py-2.5 leading-5', className)} />
    </Field>
  );
}

export function SelectBox({ label, children, className, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  const id = useId();
  const select = (
    <select id={id} {...rest} className={cn(inputBox, 'h-11 cursor-pointer pr-8', className)}>
      {children}
    </select>
  );
  return label ? (
    <Field label={label} htmlFor={id}>
      {select}
    </Field>
  ) : (
    select
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:opacity-50',
        checked ? 'bg-primary' : 'bg-border',
      )}
    >
      <span className={cn('inline-block size-5 rounded-full bg-white shadow transition', checked ? 'translate-x-6' : 'translate-x-1')} />
    </button>
  );
}

/** Pill tabs / filters. */
export function Pills<K extends string>({ value, onChange, options, label }: { value: K; onChange: (k: K) => void; options: { key: K; label: string }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="tab"
          aria-selected={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            'h-9 rounded-full px-4 text-[13px] font-semibold transition focus-visible:outline-2 focus-visible:outline-blue',
            value === o.key ? 'bg-primary text-white' : 'border border-border text-ink/85 hover:border-muted/60',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Tables

export const th = 'px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-muted';
export const td = 'px-4 py-3 align-middle';
export function Table({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-sm" aria-label={label}>
        {children}
      </table>
    </div>
  );
}
export const tr = 'border-t border-border';

// ---------------------------------------------------------------- Loading / errors

export function Loading({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3 p-5" aria-busy aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-xl bg-border/50" />
      ))}
    </div>
  );
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-center gap-3 rounded-2xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
      <AlertTriangle className="size-4 shrink-0" aria-hidden />
      <span className="flex-1">{errorText(error)}</span>
      {onRetry ? (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

/** Shows loading / error / the data. */
export function QueryView<T>({ query, children, rows }: { query: UseQueryResult<T>; children: (data: T) => ReactNode; rows?: number }) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isError) return <ErrorBox error={query.error} onRetry={() => void query.refetch()} />;
  return <Loading rows={rows} />;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="px-5 py-10 text-center text-sm text-muted">{children}</p>;
}

export function Notice({ tone = 'gold', children }: { tone?: 'gold' | 'blue' | 'danger'; children: ReactNode }) {
  const t = { gold: 'border-gold/30 bg-gold/10 text-gold', blue: 'border-blue/30 bg-blue/10 text-blue', danger: 'border-danger/30 bg-danger/10 text-danger' }[tone];
  return <div className={cn('rounded-2xl border px-4 py-3 text-xs leading-5', t)}>{children}</div>;
}

// ---------------------------------------------------------------- Dialog

/** Accessible modal: Esc closes, focus moves inside, the page behind can't be clicked. No browser alerts. */
export function Dialog({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // The latest onClose, so the effect below runs only when the dialog opens or closes —
  // not on every keystroke (which would move the focus away while typing).
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    // Focus the first field; only if there is none, the first button.
    const first = box.current?.querySelector<HTMLElement>('input, textarea, select') ?? box.current?.querySelector<HTMLElement>('button');
    first?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus();
    };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal aria-labelledby={titleId} className="w-full max-w-md rounded-3xl border border-border bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 id={titleId} className="text-base font-bold">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-muted hover:bg-border/60 hover:text-ink">
            <X className="size-4" />
          </button>
        </div>
        <div className="flex flex-col gap-4 px-5 py-4">{children}</div>
        {footer ? <div className="flex justify-end gap-2 border-t border-border px-5 py-4">{footer}</div> : null}
      </div>
    </div>
  );
}

/**
 * A dialog that asks for a reason (or other text) before an action — used for reject, suspend,
 * mark paid… The action runs only when the admin confirms.
 */
export function PromptDialog({
  open,
  onClose,
  title,
  label,
  placeholder,
  confirm,
  danger,
  run,
  intro,
  multiline = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  label: string;
  placeholder?: string;
  confirm: string;
  danger?: boolean;
  intro?: ReactNode;
  multiline?: boolean;
  run: (text: string) => Promise<unknown>;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const toast = useToast();
  const qc = useQueryClient();
  const close = () => {
    setText('');
    setError(undefined);
    onClose();
  };
  const go = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await run(text);
      // Reload everything: one action can change balances, badges and the audit log.
      void qc.invalidateQueries();
      toast('Done');
      close();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={open}
      onClose={close}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} loading={busy} onClick={() => void go()}>
            {confirm}
          </Button>
        </>
      }
    >
      {intro ? <div className="text-sm text-ink/85">{intro}</div> : null}
      {multiline ? (
        <TextArea label={label} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} error={error} />
      ) : (
        <TextInput label={label} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} error={error} onKeyDown={(e) => e.key === 'Enter' && void go()} />
      )}
    </Dialog>
  );
}

// ---------------------------------------------------------------- Toasts

type ToastFn = (text: string, tone?: 'success' | 'danger') => void;
const ToastCtx = createContext<ToastFn>(() => undefined);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; text: string; tone: 'success' | 'danger' }[]>([]);
  const show = useCallback<ToastFn>((text, tone = 'success') => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, text, tone }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 3500);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex flex-col gap-2" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            className={cn(
              'flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-xl',
              t.tone === 'success' ? 'border-success/30 bg-surface text-success' : 'border-danger/30 bg-surface text-danger',
            )}
          >
            {t.tone === 'success' ? <CheckCircle2 className="size-4" aria-hidden /> : <AlertTriangle className="size-4" aria-hidden />}
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
