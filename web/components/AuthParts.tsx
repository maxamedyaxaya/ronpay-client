'use client';

import { useQuery } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';

import { TestBox, TextInput } from '@/components/ui';
import { authApi } from '@/lib/api';
import { useConfig } from '@/lib/api/hooks';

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

/**
 * TEST MODE (no email service connected yet). Confirm email: shows the member their own code.
 * Forgot password: the live site never shows the code (anyone could type someone else's email),
 * so it tells the member to ask support, who see it in the admin panel. With sample data or on a
 * developer's computer the reset code is shown too. Shows nothing once real emails are sent.
 * `version` changes whenever a new code is sent, so the box shows the newest one.
 */
export function DevCodeBox({ purpose, email, version }: { purpose: 'confirm' | 'reset'; email?: string; version?: number }) {
  const config = useConfig();
  const code = useQuery({
    queryKey: ['devCode', purpose, email, version],
    queryFn: () => authApi.devGetCode(purpose, email),
    staleTime: 0,
  });
  if (code.data) {
    return (
      <TestBox>
        <p className="text-[13px]">
          Your code is <span className="font-mono font-bold tracking-widest">{code.data}</span>
        </p>
      </TestBox>
    );
  }
  if (purpose === 'reset' && config.data?.testMode && !code.isLoading) {
    return (
      <TestBox>
        <p className="text-[13px]">Emails aren’t switched on yet. Message support on WhatsApp and they’ll give you your code.</p>
      </TestBox>
    );
  }
  return null;
}
