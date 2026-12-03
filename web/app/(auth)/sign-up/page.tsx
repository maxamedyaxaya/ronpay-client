'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Check, Gift, Lock, Mail, User } from 'lucide-react';

import { AuthTitle } from '@/components/AuthParts';
import { Avatar, Button, Notice, TextInput } from '@/components/ui';
import { authApi, isApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { INVITE_CODE_PATTERN, cleanInviteCode } from '@/lib/invite';
import { TIER_NAMES } from '@/lib/labels';
import { safeNext, useQueryParam } from '@/lib/useQueryParam';
import { fieldErrors, signUpSchema } from '@/lib/validation';

type Field = 'name' | 'email' | 'password' | 'inviteCode';

const CODE_NOT_FOUND = 'No member has this code. Check it, or leave it empty.';

/**
 * Create account (CLAUDE.md §4.1): no email code at sign-up. The inviter is set here, once:
 * from the invite code (filled in from /invite/<code>), or from the package link the member
 * came through (/p/<code> → ?link=), whose owner becomes the inviter (§4.5.2).
 */
export default function SignUpPage() {
  const router = useRouter();
  const status = useAuth((a) => a.status);
  const signIn = useAuth((a) => a.signIn);
  const fromInvite = useQueryParam('invite');
  const linkCode = useQueryParam('link');
  const next = safeNext(useQueryParam('next'));

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [typedCode, setTypedCode] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const inviteCode = typedCode ?? cleanInviteCode(fromInvite ?? '');

  const link = useQuery({ queryKey: ['packageLink', linkCode], queryFn: () => authApi.getPackageLink(linkCode ?? ''), enabled: !!linkCode, retry: false });
  const viaLink = link.data;

  const codeComplete = INVITE_CODE_PATTERN.test(inviteCode);
  const inviter = useQuery({
    queryKey: ['inviter', inviteCode],
    queryFn: () => authApi.getInviter(inviteCode),
    enabled: codeComplete && !viaLink,
    retry: false,
  });
  const codeNotFound = codeComplete && inviter.isError;

  // After signing up through a package link, go straight to buying that package.
  const after = viaLink ? `/checkout?tier=${viaLink.tier}&link=${viaLink.code}` : next;
  // Signing in clears cached data (the package link too), so keep the destination first.
  const [dest, setDest] = useState<string | null>(null);
  useEffect(() => {
    if (status === 'signedIn') router.replace(dest ?? after);
  }, [status, dest, after, router]);

  const signUp = useMutation({
    mutationFn: authApi.signUp,
    onSuccess: (session) => {
      setDest(after);
      signIn(session);
    },
    onError: (e) => {
      if (isApiError(e) && e.code === 'EMAIL_TAKEN') setErrors({ email: 'This email is already registered. Log in instead.' });
      if (isApiError(e) && e.code === 'INVITE_NOT_FOUND') setErrors({ inviteCode: CODE_NOT_FOUND });
    },
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = signUpSchema.safeParse({ name, email, password });
    const found: Partial<Record<Field, string>> = parsed.success ? {} : fieldErrors<Field>(parsed.error);
    if (!viaLink) {
      // A filled-in code must belong to a member; an empty code is fine (no inviter).
      if (inviteCode && !codeComplete) found.inviteCode = 'Invite codes have 6 letters and numbers';
      else if (codeNotFound) found.inviteCode = CODE_NOT_FOUND;
    }
    if (!parsed.success || found.inviteCode) return setErrors(found);
    if (!viaLink && inviteCode && !inviter.data) return; // still checking the code
    setErrors({});
    signUp.mutate({ ...parsed.data, inviteCode: viaLink ? undefined : inviteCode || undefined, packageLink: viaLink?.code });
  }

  const otherError = signUp.isError && !(isApiError(signUp.error) && (signUp.error.code === 'EMAIL_TAKEN' || signUp.error.code === 'INVITE_NOT_FOUND'));
  const codeError = errors.inviteCode ?? (codeNotFound ? CODE_NOT_FOUND : undefined);
  const who = viaLink?.owner ?? (codeComplete ? inviter.data : undefined);

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <AuthTitle title="Create your account" body="Join in seconds with your email." />
      <TextInput label="Full name" icon={User} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Maxamed Yaxaye" autoComplete="name" error={errors.name} />
      <TextInput label="Email" icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" error={errors.email} />
      <TextInput
        label="Password"
        icon={Lock}
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="At least 8 characters"
        autoComplete="new-password"
        error={errors.password}
      />
      {viaLink ? null : (
        <TextInput
          label="Invite code (optional)"
          icon={Gift}
          mono
          value={inviteCode}
          onChange={(e) => {
            setTypedCode(cleanInviteCode(e.target.value));
            setErrors((x) => ({ ...x, inviteCode: undefined }));
          }}
          placeholder="e.g. K7Q2MX"
          autoCapitalize="characters"
          autoCorrect="off"
          maxLength={6}
          hint={inviteCode ? undefined : 'Got a code from a friend? Enter it here.'}
          error={codeError}
        />
      )}
      {who ? (
        <div className="flex items-center gap-3 rounded-2xl border border-success/30 bg-success/10 p-3.5">
          <Avatar initials={who.initials} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">Invited by {who.name}</p>
            <p className="text-xs text-muted">
              {viaLink ? `Through their ${TIER_NAMES[viaLink.tier]} package link · ` : ''}You will join {who.name.split(' ')[0]}’s team
            </p>
          </div>
          <Check className="size-[18px] text-success" aria-hidden />
        </div>
      ) : null}
      {linkCode && link.isError ? <Notice tone="warning" title="This package link doesn’t exist any more. You can still create an account." /> : null}
      {otherError ? <Notice tone="danger" title="Something went wrong. Please try again." /> : null}
      <Button type="submit" full loading={signUp.isPending || (codeComplete && !viaLink && inviter.isFetching)}>
        Create account
      </Button>
      <p className="text-center text-sm text-muted">
        Already have an account?{' '}
        <Link href={`/log-in?next=${encodeURIComponent(after)}`} className="font-semibold text-blue hover:underline">
          Log in
        </Link>
      </p>
      <p className="text-center text-[11px] text-muted">By continuing you agree to the Terms and Privacy Policy.</p>
    </form>
  );
}
