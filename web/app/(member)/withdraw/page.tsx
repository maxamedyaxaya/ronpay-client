'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Clock, Lock } from 'lucide-react';

import { Button, ButtonLink, Card, Notice, PageTitle, PausedPage, QueryView, TextInput } from '@/components/ui';
import { isApiError, type Config, type Profile } from '@/lib/api';
import { both, useConfig, useIdempotencyKey, useProfile, useRequestWithdrawal, useWallet } from '@/lib/api/hooks';
import { cn } from '@/lib/cn';
import { timeOf } from '@/lib/dates';
import { floorToCents, formatPercent, formatUsd, parseUsd, usd, withdrawFee } from '@/lib/money';

// Same as the app's Withdraw (CLAUDE.md §4.7): minimum, daily limit, commission, amount locked,
// PIN and a confirmed email. The checks here only help the member; the API checks everything again.
export default function WithdrawPage() {
  const wallet = useWallet();
  const config = useConfig();
  const profile = useProfile();
  return (
    <QueryView query={both(both(wallet, config), profile)}>
      {([[w, c], p]) =>
        // Paused by the admin (Settings): no form, only Contact admin.
        c.features.withdrawals === false ? (
          <PausedPage title="Withdraw" what="Withdrawals" whatsapp={c.settings.supportWhatsApp} back="/wallet" />
        ) : (
          <Body available={w.available} config={c} profile={p} />
        )
      }
    </QueryView>
  );
}

function Gate({ title, body, href, action }: { title: string; body: string; href: string; action: string }) {
  return (
    <div className="flex flex-col gap-4">
      <PageTitle title="Withdraw" back="/wallet" />
      <Notice tone="warning" title={title}>
        {body}
      </Notice>
      <ButtonLink href={href} full>
        {action}
      </ButtonLink>
    </div>
  );
}

function Body({ available, config, profile }: { available: bigint; config: Config; profile: Profile }) {
  const router = useRouter();
  const { minimum, dailyLimit, feePercent } = config.withdraw;
  const { withdrawMethod: method, withdrawNumber: number } = profile;
  const request = useRequestWithdrawal();
  const key = useIdempotencyKey();

  const [text, setText] = useState(formatUsd(minimum).slice(1));
  const [step, setStep] = useState<'amount' | 'pin'>('amount');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string>();
  const [pinError, setPinError] = useState<string>();

  // Whole cents only (CLAUDE.md §5).
  const amount = /^\d[\d,]*(\.\d{1,2})?$/.test(text.trim()) ? parseUsd(text) : null;
  const fee = amount ? withdrawFee(amount, feePercent) : null;
  const receive = amount && fee !== null ? amount - fee : null;
  const max = floorToCents(available < dailyLimit ? available : dailyLimit);
  const picks = [minimum, minimum + usd(1), minimum + usd(2)].filter((p) => p <= max);

  if (!profile.emailConfirmed)
    return <Gate title="Confirm your email first" body="For your safety, withdrawals open after you confirm your email address." href="/confirm-email" action="Confirm email" />;
  if (!method || !number)
    return <Gate title="Add a withdrawal number" body="Tell us which mobile money number your withdrawals should go to." href="/profile/withdraw-number" action="Add withdrawal number" />;
  if (!profile.hasPin) return <Gate title="Set your transaction PIN" body="Every withdrawal is confirmed with a 4-digit PIN. Set yours first." href="/profile/pin" action="Set PIN" />;

  function check(): string | undefined {
    if (!amount) return 'Enter an amount, for example 10.00';
    if (amount < minimum) return `The minimum withdrawal is ${formatUsd(minimum)}.`;
    if (amount > available) return `You can withdraw at most ${formatUsd(available)}.`;
    if (amount > dailyLimit) return `This is above your daily limit of ${formatUsd(dailyLimit)}.`;
    return undefined;
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (step === 'amount') {
      const err = check();
      setError(err);
      if (!err) setStep('pin');
      return;
    }
    if (!/^\d{4}$/.test(pin)) return setPinError('Enter your 4-digit PIN.');
    setPinError(undefined);
    if (!amount) return;
    request.mutate(
      { req: { amount, pin }, key: key.get() },
      {
        onSuccess: ({ id }) => {
          key.renew();
          router.replace(`/wallet/${id}?fresh=1`);
        },
        onError: (err) => {
          // A refused request is final for this key; a new try gets a new key.
          key.renew();
          if (!isApiError(err)) return setPinError('Something went wrong. Please try again.');
          switch (err.code) {
            case 'WRONG_PIN':
              setPin('');
              return setPinError(`Wrong PIN. ${String(err.details.left ?? '')} tries left.`);
            case 'PIN_LOCKED':
              setPin('');
              return setPinError(`Too many wrong PINs. Try again after ${timeOf(String(err.details.until))}, or reset your PIN in Profile.`);
            case 'EMAIL_NOT_CONFIRMED':
              return setPinError('Confirm your email first');
            case 'METHOD_OFF':
              return setPinError(`Withdrawals to ${String(err.details.method ?? 'this method')} are not available now. Change your withdrawal number in Profile.`);
            case 'BELOW_MINIMUM':
              setStep('amount');
              return setError(`The minimum withdrawal is ${formatUsd(minimum)}.`);
            case 'ABOVE_DAILY_LIMIT':
              setStep('amount');
              return setError(`You can withdraw up to ${formatUsd((err.details.left as bigint) ?? 0n)} more today.`);
            case 'INSUFFICIENT_BALANCE':
              setStep('amount');
              return setError(`You can withdraw at most ${formatUsd(available)}.`);
            default:
              return setPinError('Something went wrong. Please try again.');
          }
        },
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <PageTitle title="Withdraw" back="/wallet" />

      <Card className={cn('p-4', error && 'border-danger')}>
        <label htmlFor="amount" className="text-xs font-semibold text-muted">
          Enter amount
        </label>
        <div className={cn('mt-2 flex items-center rounded-2xl border-2 bg-bg px-4 focus-within:border-primary', error ? 'border-danger' : 'border-border')}>
          <span className="text-4xl font-extrabold text-muted">$</span>
          <input
            id="amount"
            value={text}
            onChange={(e) => {
              setText(e.target.value.replace(/[^0-9.]/g, ''));
              setError(undefined);
            }}
            inputMode="decimal"
            readOnly={step !== 'amount'}
            aria-invalid={!!error || undefined}
            aria-describedby="amount-help"
            placeholder="0.00"
            className="min-w-0 flex-1 bg-transparent py-2 pl-1 text-4xl font-extrabold outline-none placeholder:text-muted"
          />
        </div>
        <p id="amount-help" className="mt-2 flex justify-between text-[11px] text-muted">
          <span>Min {formatUsd(minimum)}</span>
          <span>Available {formatUsd(available)}</span>
        </p>
        {step === 'amount' ? (
          <div className="mt-3 grid grid-cols-4 gap-2 rounded-2xl border border-border bg-bg p-1" aria-label="Quick amounts">
            {[...picks.map((p) => ({ key: String(p), label: formatUsd(p, { whole: true }), value: p })), { key: 'max', label: 'Max', value: max }].map((q) => {
              const active = amount === q.value;
              return (
                <button
                  key={q.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setText(formatUsd(q.value).slice(1).replace(/,/g, ''));
                    setError(undefined);
                  }}
                  className={cn('min-h-touch rounded-xl text-[13px] font-bold', active ? 'border border-primary bg-primary/15 text-ink' : 'text-muted hover:text-ink')}
                >
                  {q.label}
                </button>
              );
            })}
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="mt-2 text-center text-xs font-medium text-danger">
            {error}
          </p>
        ) : null}
      </Card>

      <div className="flex flex-col gap-2">
        <p className="px-1 text-xs font-semibold text-muted">Send to</p>
        <Link href="/profile/withdraw-number" className="flex min-h-touch items-center gap-3 rounded-2xl border border-border bg-surface p-3.5 hover:border-muted/50">
          <span className="inline-flex size-9 items-center justify-center rounded-xl bg-success/20 text-sm font-extrabold text-success">{method.slice(0, 1)}</span>
          <span className="flex-1">
            <span className="block text-[15px] font-bold">
              {method} · {number}
            </span>
            <span className="block text-xs text-muted">Default withdrawal number</span>
          </span>
          <ChevronRight className="size-[18px] text-muted" aria-hidden />
        </Link>
      </div>

      {/* Commission: admin % of the amount (CLAUDE.md §4.7). The member receives the rest. */}
      <Card className="px-4 py-2">
        <div className="flex justify-between py-1.5 text-[13px]">
          <span className="text-muted">Amount</span>
          <span className="font-bold">{amount ? formatUsd(amount) : '—'}</span>
        </div>
        <div className="flex justify-between py-1.5 text-[13px]">
          <span className="text-muted">Commission ({formatPercent(feePercent)})</span>
          <span className="font-bold text-danger">{fee !== null ? `-${formatUsd(fee)}` : '—'}</span>
        </div>
        <div className="my-1 h-px bg-border" />
        <div className="flex justify-between py-1.5">
          <span className="text-[13px] font-bold">You receive</span>
          <span className="text-base font-bold text-success">{receive !== null ? formatUsd(receive) : '—'}</span>
        </div>
      </Card>

      <div className="flex flex-col gap-1.5 px-1 text-xs text-muted">
        <p className="flex items-center gap-2">
          <Clock className="size-3.5" aria-hidden /> Minimum {formatUsd(minimum)} · daily limit {formatUsd(dailyLimit)}
        </p>
        <p className="flex items-center gap-2">
          <Lock className="size-3.5" aria-hidden /> Amount is locked until paid or rejected
        </p>
      </div>

      <Notice tone="warning" title={config.notes.withdraw} />

      {step === 'pin' ? (
        <TextInput
          label="Transaction PIN"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          mono
          autoFocus
          maxLength={4}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          hint="Enter your 4-digit PIN to confirm."
          error={pinError}
        />
      ) : null}

      <div className="flex gap-3">
        {step === 'pin' ? (
          <Button variant="secondary" onClick={() => setStep('amount')}>
            Change amount
          </Button>
        ) : null}
        <Button type="submit" icon={Lock} className="min-w-0 flex-1" loading={request.isPending}>
          {step === 'amount' ? 'Confirm with PIN' : 'Send request'}
        </Button>
      </div>
    </form>
  );
}
