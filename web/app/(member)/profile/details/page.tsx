'use client';

import { useState } from 'react';
import { Mail, User } from 'lucide-react';
import { z } from 'zod';

import { Button, Notice, PageTitle, QueryView, TextInput } from '@/components/ui';
import type { Profile } from '@/lib/api';
import { useProfile, useUpdateProfile } from '@/lib/api/hooks';
import { fieldErrors } from '@/lib/validation';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter your full name').max(60, 'Enter your full name'),
});

/** The member's name. Email is shown but can't be changed yet. */
export default function DetailsPage() {
  const profile = useProfile();
  return <QueryView query={profile}>{(p) => <Form profile={p} />}</QueryView>;
}

function Form({ profile }: { profile: Profile }) {
  const save = useUpdateProfile();
  const [name, setName] = useState(profile.name);
  const [errors, setErrors] = useState<{ name?: string }>({});

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse({ name });
    if (!parsed.success) return setErrors(fieldErrors<'name'>(parsed.error));
    setErrors({});
    save.mutate({ name: parsed.data.name });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <PageTitle title="Personal details" back="/profile" />
      <TextInput label="Full name" icon={User} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" error={errors.name} />
      <TextInput label="Email" icon={Mail} value={profile.email} disabled hint="Your email can’t be changed yet. Contact support if you need to." />
      {save.isSuccess ? <Notice tone="success" title="Saved">Your details are up to date.</Notice> : null}
      {save.isError ? <Notice tone="danger" title="Something went wrong. Please try again." /> : null}
      <Button type="submit" full loading={save.isPending}>
        Save changes
      </Button>
    </form>
  );
}
