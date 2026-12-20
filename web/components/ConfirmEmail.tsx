'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { CodeInput, codeErrorText } from '@/components/AuthParts';
import { Button, Notice } from '@/components/ui';
import { authApi, isApiError } from '@/lib/api';
import { useConfig } from '@/lib/api/hooks';
import { useAuth } from '@/lib/auth';
import { codeSchema } from '@/lib/validation';

const RESEND_SECONDS = 60;

/**
 * The only page a member sees until their email is confirmed (CLAUDE.md §4.1). The address in the
 * browser doesn't change, so after confirming they land on the page they were going to.
 */
export function ConfirmEmail({ email }: { email: string }) {
  const queryClient = useQueryClient();
  const whatsapp = useConfig().data?.settings.supportWhatsApp;
  const signOut = useAuth((a) => a.signOut);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  // Starts at 0: the server knows when the last code was sent and answers with the seconds left.
  const [wait, setWait] = useState(0);
  const [resent, setResent] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  const [leaving, setLeaving] = useState(false);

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
    onMutate: () => {
      setResent(false);
      setSendFailed(false);
    },
    onSuccess: () => {
      setResent(true);
      setError(undefined);
      setWait(RESEND_SECONDS);
    },
    onError: (e) => {
      const seconds = isApiError(e) ? e.details?.seconds : undefined;
      if (typeof seconds === 'number') setWait(seconds);
      else setSendFailed(true);
    },
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = codeSchema.safeParse(code);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message);
    setError(undefined);
    confirm.mutate(parsed.data);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 px-4 py-8">
      <Image src="/brand/ronpay-logo.png" alt="RoomPay" width={64} height={64} priority />
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Confirm your email</h1>
        <p className="mt-1 break-words text-sm text-muted">
          Enter the 6-digit code we sent to <span className="font-semibold text-ink">{email}</span>. If you don’t see it, check your spam folder.
        </p>
      </div>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <CodeInput value={code} onChange={setCode} error={error} />
        {resent ? <Notice title="A new code is on its way." /> : null}
        {sendFailed ? <Notice tone="danger" title="We couldn’t send a code. Try again, or contact the admin." /> : null}
        <Button type="submit" full loading={confirm.isPending || confirm.isSuccess}>
          Confirm email
        </Button>
        <Button variant="ghost" full disabled={wait > 0} loading={resend.isPending} onClick={() => resend.mutate()}>
          {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
        </Button>
      </form>
      <div className="flex flex-wrap items-center justify-center gap-x-6 border-t border-border pt-3 text-sm">
        {whatsapp ? (
          <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-touch items-center gap-2 font-semibold hover:underline">
            <Image src="/whatsapp.png" alt="" width={18} height={18} />
            Contact admin
          </a>
        ) : null}
        <button
          type="button"
          disabled={leaving}
          onClick={() => {
            setLeaving(true);
            void signOut();
          }}
          className="min-h-touch font-semibold text-muted hover:text-ink"
        >
          Wrong email? Log out
        </button>
      </div>
    </main>
  );
}
