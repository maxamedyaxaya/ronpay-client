'use client';

import { useState, useSyncExternalStore, type FormEvent } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { FlaskConical, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

import { Button, Notice, TextInput } from '@/components/ui';
import { auth, type AuthenticatorSetup } from '@/lib/api';
import { errorText } from '@/lib/errors';

const noSubscribe = () => () => {};

export default function LoginPage() {
  const router = useRouter();
  const [step, setStep] = useState<'password' | 'code'>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState('');
  // First real login: the authenticator app still has to be added (CLAUDE.md §4.10).
  const [setup, setSetup] = useState<AuthenticatorSetup>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  // Read ?expired from the address bar; false on the server so the first render matches.
  const expired = useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).has('expired'),
    () => false,
  );

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      if (step === 'password') {
        const r = await auth.login(email, password);
        setDevCode(r.devCode ?? '');
        setSetup(r.setup);
        setStep('code');
      } else {
        await auth.verify2fa(code);
        router.replace('/');
      }
    } catch (err) {
      setError(errorText(err));
      if (step === 'code' && /Log in again/.test(errorText(err))) {
        setStep('password');
        setCode('');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={(e) => void submit(e)} className="flex w-full max-w-sm flex-col gap-5 rounded-3xl border border-border bg-surface p-7" noValidate>
        <div className="flex items-center gap-3">
          <Image src="/logo.png" alt="" width={44} height={44} priority />
          <div>
            <p className="text-lg font-extrabold">
              Room<span className="text-blue">Pay</span> <span className="text-xs font-semibold text-muted">Admin</span>
            </p>
            <p className="text-xs text-muted">{step === 'password' ? 'Log in to the admin panel' : 'Two-step verification'}</p>
          </div>
        </div>

        {expired && step === 'password' ? <Notice tone="blue">You were logged out after a period of no activity.</Notice> : null}

        {step === 'password' ? (
          <>
            <TextInput label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <TextInput label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </>
        ) : (
          <>
            {setup ? (
              <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-bg p-4 text-center">
                <p className="text-sm font-semibold">First login: add RoomPay Admin to your authenticator app</p>
                <p className="text-xs text-muted">Scan this with Google Authenticator, Microsoft Authenticator or a similar app.</p>
                <div className="rounded-xl bg-white p-3">
                  <QRCodeSVG value={setup.uri} size={168} title="Authenticator QR code" />
                </div>
                <p className="text-xs text-muted">
                  Can’t scan? Type this key: <span className="break-all font-mono text-ink">{setup.secret}</span>
                </p>
              </div>
            ) : null}
            <p className="flex items-start gap-2 text-sm text-ink/85">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
              Enter the 6-digit code from your authenticator app.
            </p>
            <TextInput
              label="Code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              className="text-center font-mono text-lg tracking-[0.5em]"
              autoFocus
            />
            {process.env.NODE_ENV !== 'production' && devCode ? (
              <div className="flex items-center gap-2 rounded-2xl border border-dashed border-violet/50 bg-violet/10 px-4 py-3 text-xs text-ink">
                <FlaskConical className="size-4 text-violet" aria-hidden />
                <span>
                  Test mode · your code is <b className="font-mono text-sm tracking-widest">{devCode}</b>
                </span>
              </div>
            ) : null}
          </>
        )}

        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <Button type="submit" loading={busy} className="w-full">
          {step === 'password' ? 'Continue' : 'Log in'}
        </Button>
        {step === 'code' ? (
          <Button variant="ghost" onClick={() => setStep('password')}>
            Back
          </Button>
        ) : null}
      </form>
    </main>
  );
}
