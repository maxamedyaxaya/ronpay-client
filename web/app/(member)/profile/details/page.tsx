'use client';

import { useState } from 'react';
import { AtSign, Mail, User } from 'lucide-react';
import { z } from 'zod';

import { Button, Notice, PageTitle, QueryView, TextInput } from '@/components/ui';
import type { Profile } from '@/lib/api';
import { useProfile, useUpdateProfile } from '@/lib/api/hooks';
import { fieldErrors } from '@/lib/validation';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(60, 'Enter your full name'),
  nickname: z.union([z.literal(''), z.string().trim().min(2, 'Nicknames have 2 to 20 characters').max(20, 'Nicknames have 2 to 20 characters')]),
});

/** Name and leaderboard nickname (CLAUDE.md §4.8). Email is shown but can't be changed yet. */
export default function DetailsPage() {
  const profile = useProfile();
  return <QueryView query={profile}>{(p) => <Form profile={p} />}</QueryView>;
}

function Form({ profile }: { profile: Profile }) {
  const save = useUpdateProfile();
  const [name, setName] = useState(profile.name);
  const [nickname, setNickname] = useState(profile.nickname ?? '');
  const [errors, setErrors] = useState<{ name?: string; nickname?: string }>({});

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse({ name, nickname });
    if (!parsed.success) return setErrors(fieldErrors<'name' | 'nickname'>(parsed.error));
    setErrors({});
    save.mutate({ name: parsed.data.name, nickname: parsed.data.nickname.trim() || null });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <PageTitle title="Personal details" back="/profile" />
      <TextInput label="Full name" icon={User} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" error={errors.name} />
      <TextInput
        label="Nickname (optional)"
        icon={AtSign}
        value={nickname}
        onChange={(e) => setNickname(e.target.value)}
        placeholder="e.g. Maxi"
        maxLength={20}
        hint="Shown on the leaderboard instead of your name when you turn it on in Profile."
        error={errors.nickname}
      />
      <TextInput label="Email" icon={Mail} value={profile.email} disabled hint="Your email can’t be changed yet. Contact support if you need to." />
      {save.isSuccess ? <Notice tone="success" title="Saved">Your details are up to date.</Notice> : null}
      {save.isError ? <Notice tone="danger" title="Something went wrong. Please try again." /> : null}
      <Button type="submit" full loading={save.isPending}>
        Save changes
      </Button>
    </form>
  );
}
