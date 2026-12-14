'use client';

import { KeyRound } from 'lucide-react';

import { TextInput } from '@/components/ui';

export function AuthTitle({ title, body }: { title: string; body?: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
      {body ? <p className="mt-1 text-sm text-muted">{body}</p> : null}
    </div>
  );
}

/** The 6-digit email code field (digits only, JetBrains Mono). */
export function CodeInput({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string }) {
  return (
    <TextInput
      label="6-digit code"
      icon={KeyRound}
      mono
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
      placeholder="000000"
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      error={error}
    />
  );
}

/** Turns a code error from the API into a message for the page. */
export function codeErrorText(code?: string, left?: unknown): string {
  if (code === 'CODE_EXPIRED') return 'This code has expired. Ask for a new one.';
  if (code === 'TOO_MANY_TRIES') return 'Too many wrong tries. Ask for a new code.';
  if (code === 'INVALID_CODE' && typeof left === 'number') return `Wrong code. ${left} tries left.`;
  if (code === 'INVALID_CODE') return 'Too many wrong tries. Ask for a new code.';
  return 'Something went wrong. Please try again.';
}

