'use client';

import { useState, useSyncExternalStore, type FormEvent } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';

import { Button, Notice, TextInput } from '@/components/ui';
import { auth } from '@/lib/api';
import { errorText } from '@/lib/errors';

const noSubscribe = () => () => {};

/** Admin login: email + password (CLAUDE.md §4.10). */
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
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
      await auth.login(email, password);
      router.replace('/');
    } catch (err) {
      setError(errorText(err));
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
            <p className="text-xs text-muted">Log in to the admin panel</p>
          </div>
        </div>

        {expired ? <Notice tone="blue">You were logged out after a period of no activity.</Notice> : null}

        <TextInput label="Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <TextInput label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />

        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
        <Button type="submit" loading={busy} className="w-full">
          Log in
        </Button>
      </form>
    </main>
  );
}
