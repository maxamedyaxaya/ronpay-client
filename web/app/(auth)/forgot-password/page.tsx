'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import { Lock, Mail } from 'lucide-react';

import { AuthTitle, CodeInput, DevCodeBox, codeErrorText } from '@/components/AuthParts';
import { Button, Notice, TextInput } from '@/components/ui';
import { authApi, isApiError } from '@/lib/api';
import { useQueryParam } from '@/lib/useQueryParam';
import { emailSchema, fieldErrors, resetSchema } from '@/lib/validation';

/**
 * Forgot password (CLAUDE.md §4.1): email → 6-digit code + new password.
 * Step 1 always shows the same message, so nobody can learn which emails are registered.
 */
export default function ForgotPasswordPage() {
  const router = useRouter();
  const fromLogin = useQueryParam('email') ?? '';
  const [typed, setTyped] = useState<string | null>(null);
  const email = typed ?? fromLogin;
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; code?: string; password?: string }>({});

  const request = useMutation({ mutationFn: authApi.requestPasswordReset, onSuccess: (_v, to) => setSentTo(to) });
  const reset = useMutation({
    mutationFn: (v: { code: string; password: string }) => authApi.resetPassword(sentTo ?? '', v.code, v.password),
    onSuccess: () => router.replace('/log-in?reset=1'),
    onError: (e) => {
      if (isApiError(e)) setErrors({ code: codeErrorText(e.code, e.details?.left) });
    },
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (sentTo === null) {
      const parsed = emailSchema.safeParse(email);
      if (!parsed.success) return setErrors({ email: parsed.error.issues[0]?.message });
      setErrors({});
      return request.mutate(parsed.data);
    }
    const parsed = resetSchema.safeParse({ code, password });
    if (!parsed.success) return setErrors(fieldErrors<'code' | 'password'>(parsed.error));
    setErrors({});
    reset.mutate(parsed.data);
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <AuthTitle title="Reset your password" body="Enter your email and we will send you a 6-digit code." />
      {sentTo === null ? (
        <TextInput label="Email" icon={Mail} type="email" value={email} onChange={(e) => setTyped(e.target.value)} placeholder="you@example.com" autoComplete="email" error={errors.email} />
      ) : (
        <>
          <Notice title={`If this email is registered, we sent a code to ${sentTo}. It is valid for 15 minutes.`} />
          <CodeInput value={code} onChange={setCode} error={errors.code} />
          <DevCodeBox purpose="reset" email={sentTo} version={request.submittedAt} />
          <TextInput
            label="New password"
            icon={Lock}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            autoComplete="new-password"
            error={errors.password}
          />
        </>
      )}
      {request.isError ? <Notice tone="danger" title="Something went wrong. Please try again." /> : null}
      <Button type="submit" full loading={request.isPending || reset.isPending}>
        {sentTo === null ? 'Send code' : 'Set new password'}
      </Button>
      {sentTo !== null ? (
        <Button variant="ghost" full disabled={request.isPending} onClick={() => request.mutate(sentTo)}>
          Send a new code
        </Button>
      ) : null}
      <Link href="/log-in" className="text-center text-sm font-semibold text-blue hover:underline">
        Back to log in
      </Link>
    </form>
  );
}
