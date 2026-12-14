'use client';

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Phone } from 'lucide-react';

import { Button, ButtonLink, Field, Notice, PageTitle, QueryView, TextInput, useToast } from '@/components/ui';
import type { Config, MobileMethod, Profile } from '@/lib/api';
import { both, useConfig, useProfile, useSetWithdrawNumber } from '@/lib/api/hooks';
import { pinErrorText } from '@/lib/pin-errors';
import { phonePlaceholder } from '@/lib/labels';

/**
 * Where withdrawals are sent (CLAUDE.md §4.7: mobile money, the member's chosen number).
 * Saving needs the PIN, and the member gets a security notice, so nobody can quietly redirect payouts.
 */
export default function WithdrawNumberPage() {
  const profile = useProfile();
  const config = useConfig();
  return <QueryView query={both(profile, config)}>{([p, c]) => <Form profile={p} config={c} />}</QueryView>;
}

function Form({ profile, config }: { profile: Profile; config: Config }) {
  const save = useSetWithdrawNumber();
  const router = useRouter();
  const toast = useToast();
  // The admin's list of methods members can be paid to (§4.7).
  const methods = config.withdrawMethods;
  const selectId = useId();
  const [method, setMethod] = useState<MobileMethod>(methods.find((m) => m.name === profile.withdrawMethod)?.key ?? methods[0]?.key ?? '');
  const [number, setNumber] = useState(profile.withdrawNumber ?? '');
  const [pin, setPin] = useState('');
  const [errors, setErrors] = useState<{ number?: string; pin?: string }>({});

  if (!profile.hasPin) {
    return (
      <div className="flex flex-col gap-4">
        <PageTitle title="Withdrawal number" back="/profile" />
        <Notice tone="warning" title="Set your transaction PIN first">
          Changing where your money goes is confirmed with your 4-digit PIN.
        </Notice>
        <ButtonLink href="/profile/pin" full>
          Set PIN
        </ButtonLink>
      </div>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const digits = number.replace(/\D/g, '');
    const found: typeof errors = {};
    if (digits.length < 7 || digits.length > 15) found.number = 'Enter the full mobile money number.';
    if (!/^\d{4}$/.test(pin)) found.pin = 'Enter your 4-digit PIN.';
    setErrors(found);
    if (found.number || found.pin) return;
    save.mutate(
      { method, number, pin },
      {
        // Back to where the member came from (Withdraw or Profile), which shows the new number (owner's request, Dec 2026).
        // The PIN is cleared first, so it's never filled in when the page is opened again.
        onSuccess: () => {
          setPin('');
          setErrors({});
          save.reset();
          toast('Withdrawal number saved');
          if (window.history.length > 1) router.back();
          else router.push('/profile');
        },
        onError: (err) => {
          setPin('');
          setErrors({ pin: pinErrorText(err) ?? 'Something went wrong. Please try again.' });
        },
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <PageTitle title="Withdrawal number" note="Where your withdrawals are sent" back="/profile" />
      <Field label="Mobile money" htmlFor={selectId}>
        <select
          id={selectId}
          value={method}
          onChange={(e) => setMethod(e.target.value as MobileMethod)}
          className="h-12 w-full cursor-pointer rounded-2xl border border-border bg-bg px-4 text-[15px] outline-none focus:border-blue focus:ring-2 focus:ring-blue/25"
        >
          {methods.map((m) => (
            <option key={m.key} value={m.key}>
              {m.name}
            </option>
          ))}
        </select>
      </Field>
      <TextInput
        label="Number"
        icon={Phone}
        inputMode="tel"
        autoComplete="tel"
        value={number}
        onChange={(e) => setNumber(e.target.value)}
        placeholder={phonePlaceholder(methods.find((x) => x.key === method)?.name)}
        maxLength={20}
        hint="Use the number registered with this mobile money service, in your name."
        error={errors.number}
      />
      <TextInput
        label="Transaction PIN"
        type="password"
        inputMode="numeric"
        autoComplete="off"
        mono
        maxLength={4}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
        hint="Confirm the change with your 4-digit PIN."
        error={errors.pin}
      />
      <Button type="submit" full loading={save.isPending}>
        Save number
      </Button>
    </form>
  );
}
