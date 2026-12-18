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
  type TextareaHTMLAttributes,
} from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, Copy, Eye, EyeOff, FlaskConical, Info, Loader2, X, type LucideIcon } from 'lucide-react';

import { cn } from '@/lib/cn';
import { errorText } from '@/lib/errors';
import { TIER_NAMES } from '@/lib/labels';
import { TIER_BG, TIER_FILL, type TierKey } from '@/lib/theme';

/**
 * The website's building blocks. Same look as the app and admin panel: tokens from
 * tailwind-preset.js only (CLAUDE.md §7), touch targets of at least 44 px, visible focus.
 */

// ---------------------------------------------------------------- Buttons

type Variant = 'primary' | 'secondary' | 'outline' | 'gold' | 'danger' | 'ghost' | 'light' | 'glass';
const variants: Record<Variant, string> = {
  primary: 'bg-primary text-white hover:brightness-110',
  secondary: 'border border-border bg-surface text-ink hover:border-muted/50',
  outline: 'border-2 border-primary text-ink hover:bg-primary/10',
  gold: 'bg-gold text-bg hover:brightness-105',
  danger: 'border border-danger/40 bg-danger/10 text-danger hover:bg-danger/20',
  ghost: 'text-blue hover:bg-blue/10',
  light: 'bg-white text-bg hover:bg-white/90',
  glass: 'border border-white/30 bg-white/10 text-white hover:bg-white/20',
};
const sizes = { sm: 'min-h-touch px-3.5 text-[13px]', md: 'min-h-12 px-5 text-[15px]' };
const buttonBase =
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-not-allowed disabled:opacity-50';

export function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading,
  full,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md'; icon?: LucideIcon; loading?: boolean; full?: boolean }) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(buttonBase, sizes[size], variants[variant], full && 'w-full', className)}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : Icon ? <Icon className="size-4" aria-hidden /> : null}
      {children}
    </button>
  );
}

/** A link that looks like a button. */
export function ButtonLink({
  href,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  full,
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  size?: 'sm' | 'md';
  icon?: LucideIcon;
  full?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={cn(buttonBase, sizes[size], variants[variant], full && 'w-full', className)}>
      {Icon ? <Icon className="size-4" aria-hidden /> : null}
      {children}
    </Link>
  );
}

// ---------------------------------------------------------------- Brand

/** The client's logo (public/brand/ronpay-logo.png). Never redrawn (CLAUDE.md §7). */
export function Logo({ size = 40, withName = false, className }: { size?: number; withName?: boolean; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <Image src="/brand/ronpay-logo.png" alt={withName ? '' : 'RoomPay'} width={size} height={size} priority />
      {withName ? <span className="text-lg font-extrabold tracking-tight text-ink">RoomPay</span> : null}
    </span>
  );
}

const OUTER = '50,3 92,27 92,73 50,97 8,73 8,27';
const INNER = '50,30 67,40 67,60 50,70 33,60 33,40';

/** Pointy-top hexagon, the brand shape: package badges, reward days, medals. */
export function HexBadge({
  tier,
  variant = 'tier',
  size = 40,
  className,
  children,
  label,
}: {
  tier?: TierKey;
  variant?: 'tier' | 'filled' | 'outline' | 'empty';
  size?: number;
  className?: string;
  children?: ReactNode;
  label?: string;
}) {
  // Colour comes from the tier token, or from `className` (e.g. fill-gold stroke-gold).
  const tone = tier ? cn(TIER_FILL[tier], tierStroke[tier]) : className;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <svg viewBox="0 0 100 100" width={size} height={size} className={cn('absolute inset-0', tone)}>
        {variant === 'tier' && (
          <>
            <polygon points={OUTER} fillOpacity={0.12} strokeWidth={7} strokeLinejoin="round" />
            {!children && <polygon points={INNER} stroke="none" />}
          </>
        )}
        {variant === 'filled' && <polygon points={OUTER} strokeWidth={4} strokeLinejoin="round" />}
        {variant === 'outline' && <polygon points={OUTER} fillOpacity={0.15} strokeWidth={6} strokeLinejoin="round" />}
        {variant === 'empty' && <polygon points={OUTER} className="fill-surface stroke-border" strokeWidth={6} strokeLinejoin="round" />}
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}
const tierStroke: Record<TierKey, string> = {
  bronze: 'stroke-tier-bronze',
  silver: 'stroke-tier-silver',
  gold: 'stroke-tier-gold',
  platinum: 'stroke-tier-platinum',
  diamond: 'stroke-tier-diamond',
  royal: 'stroke-tier-royal',
};

/** Small tier dot + name. */
export function TierName({ tier }: { tier: TierKey }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn('size-2 rounded-full', TIER_BG[tier])} aria-hidden />
      {TIER_NAMES[tier]}
    </span>
  );
}

export function Avatar({ initials, className }: { initials: string; className?: string }) {
  return (
    <span className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-border text-[13px] font-bold text-ink', className)} aria-hidden>
      {initials}
    </span>
  );
}

// ---------------------------------------------------------------- Layout bits

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn('rounded-3xl border border-border bg-surface', className)}>{children}</section>;
}

/** Page title with an optional back link and a right-hand action. */
export function PageTitle({ title, note, back, right }: { title: string; note?: string; back?: string; right?: ReactNode }) {
  return (
    <header className="flex items-center gap-3">
      {back ? (
        <Link href={back} aria-label="Back" className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl border border-border bg-surface hover:border-muted/50">
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
      ) : null}
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        {note ? <p className="mt-0.5 text-sm text-muted">{note}</p> : null}
      </div>
      {right}
    </header>
  );
}

export function SectionTitle({ title, note, href, action }: { title: string; note?: string; href?: string; action?: string }) {
  return (
    <div className="mt-2 flex items-baseline justify-between gap-3">
      <h2 className="text-[17px] font-bold">
        {title}
        {note ? <span className="ml-2 text-xs font-medium text-muted">{note}</span> : null}
      </h2>
      {href ? (
        <Link href={href} className="text-sm font-semibold text-blue hover:underline">
          {action ?? 'See all'}
        </Link>
      ) : null}
    </div>
  );
}

type Tone = 'blue' | 'violet' | 'success' | 'gold' | 'danger';
export const toneBox: Record<Tone, string> = {
  blue: 'bg-blue/15 text-blue',
  violet: 'bg-violet/20 text-violet',
  success: 'bg-success/15 text-success',
  gold: 'bg-gold/15 text-gold',
  danger: 'bg-danger/15 text-danger',
};

export function StatBox({ label, value, icon: Icon, tone }: { label: string; value: ReactNode; icon: LucideIcon; tone: Tone }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-4">
      <span className={cn('inline-flex size-10 shrink-0 items-center justify-center rounded-xl', toneBox[tone])}>
        <Icon className="size-[18px]" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        <p className="text-lg font-extrabold">{value}</p>
      </div>
    </div>
  );
}

/** Small label + value boxes in a row. */
export function MiniStats({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {items.map((i) => (
        <div key={i.label} className="rounded-2xl border border-border bg-surface px-3 py-2.5">
          <p className="truncate text-[11px] text-muted">{i.label}</p>
          <p className="mt-0.5 truncate text-[15px] font-bold">{i.value}</p>
        </div>
      ))}
    </div>
  );
}

export function Pill({ tone, children }: { tone: Tone | 'muted'; children: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold', tone === 'muted' ? 'bg-border text-muted' : toneBox[tone])}>
      {children}
    </span>
  );
}

const noticeTone = {
  info: { box: 'border-blue/30 bg-blue/10', icon: Info, color: 'text-blue' },
  success: { box: 'border-success/30 bg-success/10', icon: CheckCircle2, color: 'text-success' },
  warning: { box: 'border-gold/30 bg-gold/10', icon: AlertTriangle, color: 'text-gold' },
  danger: { box: 'border-danger/30 bg-danger/10', icon: AlertTriangle, color: 'text-danger' },
};

export function Notice({ tone = 'info', title, children }: { tone?: keyof typeof noticeTone; title: string; children?: ReactNode }) {
  const t = noticeTone[tone];
  return (
    <div className={cn('flex gap-3 rounded-2xl border p-4', t.box)} role={tone === 'danger' ? 'alert' : undefined}>
      <t.icon className={cn('mt-0.5 size-[18px] shrink-0', t.color)} aria-hidden />
      <div className="min-w-0 text-sm">
        <p className="font-semibold text-ink">{title}</p>
        {children ? <div className="mt-1 text-[13px] leading-5 text-muted">{children}</div> : null}
      </div>
    </div>
  );
}

/** TEST MODE ONLY box (violet, dashed): codes the pretend server "emailed", acting as admin… */
export function TestBox({ title = 'Test mode', children }: { title?: string; children: ReactNode }) {
  if (process.env.NODE_ENV === 'production') return null;
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-violet/50 bg-violet/10 p-4">
      <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-violet">
        <FlaskConical className="size-4" aria-hidden />
        {title}
      </p>
      {children}
    </div>
  );
}

/** A label and value with a Copy button. */
export function CopyRow({ label, value, mono, divider = true }: { label: string; value: string; mono?: boolean; divider?: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard
      .writeText(value)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => undefined);
  };
  return (
    <div className={cn('flex items-center gap-3 py-2.5', divider && 'border-b border-border')}>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-muted">{label}</p>
        <p className={cn('truncate text-[15px] font-bold', mono && 'font-mono tracking-wide')}>{value}</p>
      </div>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? `${label} copied` : `Copy ${label.toLowerCase()}`}
        className="inline-flex min-h-touch items-center gap-1.5 rounded-xl bg-primary/15 px-3 text-[13px] font-bold text-blue hover:bg-primary/25"
      >
        {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

/** Pill tabs (one choice). */
export function Segmented<K extends string>({ value, onChange, options, label }: { value: K; onChange: (k: K) => void; options: { key: K; label: string }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 rounded-2xl border border-border bg-surface p-1">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="tab"
          aria-selected={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            'min-h-touch flex-1 rounded-xl px-2 text-[13px] font-bold transition focus-visible:outline-2 focus-visible:outline-blue',
            value === o.key ? 'bg-primary text-white' : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Filter chips that may wrap. */
export function Chips<K extends string>({ value, onChange, options, label }: { value: K; onChange: (k: K) => void; options: { key: K; label: string }[]; label: string }) {
  return (
    // One row that scrolls sideways on phones, like the app; wraps on wider screens.
    <div role="tablist" aria-label={label} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="tab"
          aria-selected={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            'min-h-10 shrink-0 whitespace-nowrap rounded-full px-4 text-[13px] font-semibold transition focus-visible:outline-2 focus-visible:outline-blue',
            value === o.key ? 'bg-primary text-white' : 'border border-border text-ink/85 hover:border-muted/60',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SlotBar({ used, total, tier }: { used: number; total: number; tier: TierKey }) {
  const full = used >= total;
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-xs">
        <span className="text-muted">Package link slots</span>
        <span className={cn('font-bold', full ? 'text-gold' : 'text-ink')}>{full ? 'Full' : `${total - used} left`}</span>
      </div>
      <div className="flex gap-1.5" role="img" aria-label={`${used} of ${total} slots used`}>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={cn('h-2 flex-1 rounded-full', i < used ? TIER_BG[tier] : 'bg-border')} />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Forms

export function Field({ label, hint, error, children, htmlFor }: { label: string; hint?: ReactNode; error?: string; children: ReactNode; htmlFor: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-[13px] font-semibold text-ink/90">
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
  'w-full rounded-2xl border bg-bg px-4 text-[15px] text-ink placeholder:text-muted/70 outline-none transition focus:border-blue focus:ring-2 focus:ring-blue/25 disabled:opacity-60';

export function TextInput({
  label,
  hint,
  error,
  icon: Icon,
  prefix,
  mono,
  className,
  type,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode; error?: string; icon?: LucideIcon; prefix?: string; mono?: boolean }) {
  const id = useId();
  // Passwords and PINs get a show/hide button (owner's request, Dec 2026).
  const secret = type === 'password';
  const [shown, setShown] = useState(false);
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      <div className="relative">
        {Icon ? <Icon className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted" aria-hidden /> : null}
        {prefix ? <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-[15px] text-muted">{prefix}</span> : null}
        <input
          id={id}
          {...rest}
          type={secret && shown ? 'text' : type}
          aria-invalid={!!error || undefined}
          className={cn(inputBox, 'h-12', error ? 'border-danger' : 'border-border', (Icon || prefix) && 'pl-11', prefix && !Icon && 'pl-8', mono && 'font-mono tracking-wider', secret && 'pr-12', className)}
        />
        {secret ? (
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-label={shown ? 'Hide password' : 'Show password'}
            aria-pressed={shown}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-2xl text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-blue"
          >
            {shown ? <EyeOff className="size-[18px]" aria-hidden /> : <Eye className="size-[18px]" aria-hidden />}
          </button>
        ) : null}
      </div>
    </Field>
  );
}

export function TextArea({ label, hint, error, className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string; error?: string }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      <textarea id={id} rows={5} {...rest} aria-invalid={!!error || undefined} className={cn(inputBox, 'resize-y py-3 leading-6', error ? 'border-danger' : 'border-border', className)} />
    </Field>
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

// ---------------------------------------------------------------- Loading / errors

type Loadable<T> = { data: T | undefined; isError: boolean; error?: unknown; refetch: () => Promise<unknown> };

export function Loading({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-busy aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-16 animate-pulse rounded-2xl bg-surface" />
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
export function QueryView<T>({ query, children, rows }: { query: Loadable<T>; children: (data: T) => ReactNode; rows?: number }) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isError) return <ErrorBox error={query.error} onRetry={() => void query.refetch()} />;
  return <Loading rows={rows} />;
}

// ---------------------------------------------------------------- Dialog

/** Accessible modal: Esc closes, focus moves inside, the page behind can't be clicked. No browser alerts. */
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>('button')?.focus();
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
      <div ref={box} role="dialog" aria-modal aria-labelledby={titleId} className="w-full max-w-sm rounded-3xl border border-border bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 id={titleId} className="text-base font-bold">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex size-11 items-center justify-center rounded-xl text-muted hover:bg-border/60 hover:text-ink">
            <X className="size-4" />
          </button>
        </div>
        <div className="flex flex-col gap-4 px-5 py-5">{children}</div>
      </div>
    </div>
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
      <div className="pointer-events-none fixed inset-x-4 bottom-24 z-[60] flex flex-col items-center gap-2 lg:bottom-6" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            className={cn(
              'flex items-center gap-2 rounded-2xl border bg-surface px-4 py-3 text-sm font-semibold shadow-xl',
              t.tone === 'success' ? 'border-success/30 text-success' : 'border-danger/30 text-danger',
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

// ---------------------------------------------------------------- Paused page

/**
 * Deposits or withdrawals paused by the admin (Settings): the page says it isn't working right
 * now and offers a Contact admin button (WhatsApp support number). Official logo, never redrawn.
 */
export function PausedPage({ title, what, whatsapp, back }: { title: string; what: string; whatsapp: string; back: string }) {
  return (
    <div className="flex flex-col gap-4">
      <PageTitle title={title} back={back} />
      <Notice tone="warning" title={`${what} are paused right now`}>
        This page isn’t working at the moment. Please contact the admin, or try again later.
      </Notice>
      <a
        href={`https://wa.me/${whatsapp}`}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(buttonBase, sizes.md, variants.primary, 'w-full')}
      >
        <Image src="/whatsapp.png" alt="" width={20} height={20} />
        Contact admin
      </a>
    </div>
  );
}
