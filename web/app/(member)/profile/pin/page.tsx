'use client';

import { useState } from 'react';
import { Lock } from 'lucide-react';

import { Button, ButtonLink, Notice, PageTitle, QueryView, TextInput } from '@/components/ui';
import { isApiError, type Profile } from '@/lib/api';
import { useProfile, useResetPin, useSetPin } from '@/lib/api/hooks';
import { pinErrorText } from '@/lib/pin-errors';

type Mode = 'set' | 'change' | 'reset';
type Field = 'current' | 'password' | 'newPin' | 'confirm';

function PinInput({ label, value, onChange, error, hint }: { label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string }) {
  return (
    <TextInput
      label={label}
      type="password"
      inputMode="numeric"
      autoComplete="off"
      mono
      maxLength={4}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))}
      error={error}
      hint={hint}
    />
  );
}

/**
 * Transaction PIN (CLAUDE.md §4.7: withdrawals need it). Set one, change it with the current PIN,
 * or (forgot PIN) set a new one with the account password, which also ends a PIN lock.
 */
export default function PinPage() {
  const profile = useProfile();
  return <QueryView query={profile}>{(p) => <Form profile={p} />}</QueryView>;
}

function Form({ profile }: { profile: Profile }) {
  const [mode, setMode] = useState<Mode>(profile.hasPin ? 'change' : 'set');
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const setPin = useSetPin();
  const resetPin = useResetPin();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const found: Partial<Record<Field, string>> = {};
    if (mode === 'change' && !/^\d{4}$/.test(current)) found.current = 'Enter your current 4-digit PIN.';
    if (mode === 'reset' && !password) found.password = 'Enter your account password.';
    if (!/^\d{4}$/.test(newPin)) found.newPin = 'The PIN has 4 digits.';
    else if (/^(\d)\1{3}$/.test(newPin)) found.newPin = 'Choose a PIN that is harder to guess.';
    else if (mode === 'change' && newPin === current) found.newPin = 'The new PIN must be different.';
    if (!found.newPin && confirm !== newPin) found.confirm = 'The two PINs don’t match.';
    setErrors(found);
    if (Object.keys(found).length) return;
    if (mode === 'reset') {
      resetPin.mutate(
        { password, newPin },
        { onError: (err) => setErrors(isApiError(err) && err.code === 'INVALID_CREDENTIALS' ? { password: 'Wrong password.' } : { newPin: 'Something went wrong. Please try again.' }) },
      );
    } else {
      setPin.mutate(
        { currentPin: mode === 'change' ? current : undefined, newPin },
        {
          onError: (err) => {
            setCurrent('');
            setErrors(pinErrorText(err) ? { current: pinErrorText(err) } : { newPin: 'Something went wrong. Please try again.' });
          },
        },
      );
    }
  }

  if (setPin.isSuccess || resetPin.isSuccess) {
    return (
      <div className="flex flex-col gap-4">
        <PageTitle title="Transaction PIN" back="/profile" />
        <Notice tone="success" title={mode === 'set' ? 'PIN set' : 'PIN changed'}>
          You will be asked for this PIN before every withdrawal.
        </Notice>
        <ButtonLink href="/profile" full>
          Done
        </ButtonLink>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <PageTitle title="Transaction PIN" note={mode === 'set' ? 'Set your PIN' : mode === 'change' ? 'Change your PIN' : 'Forgot PIN'} back="/profile" />
      {mode === 'set' ? <Notice title="Every withdrawal is confirmed with this 4-digit PIN">Don’t share it with anyone, not even RoomPay staff.</Notice> : null}
      {mode === 'reset' ? <Notice title="Use your account password">Enter the password you log in with, then choose a new PIN.</Notice> : null}
      {mode === 'change' ? <PinInput label="Current PIN" value={current} onChange={setCurrent} error={errors.current} /> : null}
      {mode === 'reset' ? (
        <TextInput label="Account password" icon={Lock} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
      ) : null}
      <PinInput label="New PIN" value={newPin} onChange={setNewPin} error={errors.newPin} />
      <PinInput label="Repeat new PIN" value={confirm} onChange={setConfirm} error={errors.confirm} />
      {mode === 'change' ? (
        <button
          type="button"
          onClick={() => {
            setErrors({});
            setMode('reset');
          }}
          className="self-start py-2 text-[13px] font-semibold text-blue hover:underline"
        >
          Forgot PIN?
        </button>
      ) : null}
      <Button type="submit" icon={Lock} full loading={setPin.isPending || resetPin.isPending}>
        {mode === 'set' ? 'Set PIN' : 'Save new PIN'}
      </Button>
    </form>
  );
}
