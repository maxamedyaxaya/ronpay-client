'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Lock, Mail } from 'lucide-react';

import { AuthTitle } from '@/components/AuthParts';
import { Button, Notice, TestBox, TextInput } from '@/components/ui';
import { authApi, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { safeNext, useQueryParam } from '@/lib/useQueryParam';
import { fieldErrors, logInSchema } from '@/lib/validation';

type Field = 'email' | 'password';

// Same account as the app: email + password only (CLAUDE.md §4.1).
export default function LogInPage() {
  const router = useRouter();
  const status = useAuth((a) => a.status);
  const signIn = useAuth((a) => a.signIn);
  const next = safeNext(useQueryParam('next'));
  const reset = useQueryParam('reset');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});

  // Already logged in (or just logged in): go on to where the member was heading.
  useEffect(() => {
    if (status === 'signedIn') router.replace(next);
  }, [status, next, router]);

  const logIn = useMutation({
    mutationFn: (v: { email: string; password: string }) => authApi.logIn(v.email, v.password),
    onSuccess: (session) => signIn(session),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = logInSchema.safeParse({ email, password });
    if (!parsed.success) return setErrors(fieldErrors<Field>(parsed.error));
    setErrors({});
    logIn.mutate(parsed.data);
  }

  const wrong = isApiError(logIn.error) && logIn.error.code === 'INVALID_CREDENTIALS';
  const nextQuery = next !== '/home' ? `?next=${encodeURIComponent(next)}` : '';

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <AuthTitle title="Welcome back" body="Log in to see your earnings and team." />
      {reset ? (
        <Notice tone="success" title="Password changed">
          For your safety you were logged out on all devices. Log in with your new password.
        </Notice>
      ) : null}
      <TextInput label="Email" icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" error={errors.email} />
      <TextInput
        label="Password"
        icon={Lock}
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Your password"
        autoComplete="current-password"
        error={errors.password}
      />
      <Link href={`/forgot-password?email=${encodeURIComponent(email)}`} className="-mt-2 self-end py-2 text-[13px] font-semibold text-blue hover:underline">
        Forgot password?
      </Link>
      {wrong ? <Notice tone="danger" title="Email or password is incorrect." /> : logIn.isError ? <Notice tone="danger" title="Something went wrong. Please try again." /> : null}
      <Button type="submit" full loading={logIn.isPending}>
        Log in
      </Button>
      <p className="text-center text-sm text-muted">
        New to RoomPay?{' '}
        <Link href={`/sign-up${nextQuery}`} className="font-semibold text-blue hover:underline">
          Create account
        </Link>
      </p>
      <TestBox title="Test mode · sample accounts">
        <p className="text-[13px] leading-5">
          Sample data lives in this tab and resets when you reload the page. Test logins are in <span className="font-mono">web/README.md</span>.
        </p>
      </TestBox>
    </form>
  );
}
