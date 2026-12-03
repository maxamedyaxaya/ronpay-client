'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { CodeInput, DevCodeBox, codeErrorText } from '@/components/AuthParts';
import { Button, ButtonLink, Notice, PageTitle } from '@/components/ui';
import { authApi, isApiError } from '@/lib/api';
import { useProfile } from '@/lib/api/hooks';
import { codeSchema } from '@/lib/validation';

const RESEND_SECONDS = 60;

/** Confirm email with the 6-digit code (CLAUDE.md §4.1). Needed before the first withdrawal. */
export default function ConfirmEmailPage() {
  const queryClient = useQueryClient();
  const profile = useProfile().data;
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [wait, setWait] = useState(RESEND_SECONDS);
  const [resent, setResent] = useState(false);

  // Countdown before "Send a new code" can be used again.
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const confirm = useMutation({
    mutationFn: authApi.confirmEmail,
    onSuccess: () => queryClient.invalidateQueries(),
    onError: (e) => setError(isApiError(e) ? codeErrorText(e.code, e.details?.left) : 'Something went wrong. Please try again.'),
  });
  const resend = useMutation({
    mutationFn: authApi.sendEmailCode,
    onSuccess: () => {
      setResent(true);
      setError(undefined);
      setWait(RESEND_SECONDS);
    },
    onError: (e) => {
      const seconds = isApiError(e) ? e.details?.seconds : undefined;
      if (typeof seconds === 'number') setWait(seconds);
    },
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = codeSchema.safeParse(code);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message);
    setError(undefined);
    confirm.mutate(parsed.data);
  }

  if (profile?.emailConfirmed || confirm.isSuccess) {
    return (
      <div className="flex flex-col gap-4">
        <PageTitle title="Confirm your email" back="/profile" />
        <Notice tone="success" title="Email confirmed">
          You can now withdraw your earnings.
        </Notice>
        <ButtonLink href="/home" full>
          Back to Home
        </ButtonLink>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <PageTitle title="Confirm your email" note={`We sent a 6-digit code to ${profile?.email ?? 'your email'}. Enter it below.`} back="/profile" />
      <CodeInput value={code} onChange={setCode} error={error} />
      <DevCodeBox purpose="confirm" version={resend.submittedAt} />
      {resent ? <Notice title="A new code is on its way." /> : null}
      <Button type="submit" full loading={confirm.isPending}>
        Confirm email
      </Button>
      <Button variant="ghost" full disabled={wait > 0} loading={resend.isPending} onClick={() => resend.mutate()}>
        {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
      </Button>
    </form>
  );
}
