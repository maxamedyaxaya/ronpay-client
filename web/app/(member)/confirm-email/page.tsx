'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** MemberShell shows the Confirm your email form until the email is confirmed (§4.1); after that this old address goes Home. */
export default function ConfirmEmailPage() {
  const router = useRouter();
  useEffect(() => router.replace('/home'), [router]);
  return null;
}
