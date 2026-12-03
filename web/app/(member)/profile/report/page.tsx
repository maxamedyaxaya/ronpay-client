'use client';

import { useState } from 'react';
import { Hash } from 'lucide-react';

import { Button, ButtonLink, Notice, PageTitle, Segmented, TextArea, TextInput } from '@/components/ui';
import { useReportProblem } from '@/lib/api/hooks';

type Kind = 'deposit' | 'withdrawal';

/** Report a payment problem. Saved for the admin's Support page (CLAUDE.md §4.10). */
export default function ReportPage() {
  const report = useReportProblem();
  const [kind, setKind] = useState<Kind>('deposit');
  const [reference, setReference] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string>();

  if (report.isSuccess) {
    return (
      <div className="flex flex-col gap-4">
        <PageTitle title="Report a payment problem" back="/profile" />
        <Notice tone="success" title="We received your report">
          Our team will look at it and reply by email or WhatsApp, usually within 24 hours.
        </Notice>
        <ButtonLink href="/profile" full>
          Done
        </ButtonLink>
      </div>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = message.trim();
    if (text.length < 10) return setError('Describe the problem in a few words (at least 10 characters).');
    setError(undefined);
    report.mutate({ kind, reference: reference.trim() || undefined, message: text });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <PageTitle title="Report a payment problem" back="/profile" />
      <div className="flex flex-col gap-1.5">
        <p className="text-[13px] font-semibold text-ink/90">Problem with a</p>
        <Segmented label="Problem with a" value={kind} onChange={setKind} options={[{ key: 'deposit', label: 'Deposit' }, { key: 'withdrawal', label: 'Withdrawal' }]} />
      </div>
      <TextInput
        label="Transaction reference (optional)"
        icon={Hash}
        mono
        value={reference}
        onChange={(e) => setReference(e.target.value)}
        placeholder="e.g. EV82K1"
        maxLength={40}
        hint="You find it in the payment SMS or in your Wallet history."
      />
      <TextArea
        label="What happened?"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        maxLength={1000}
        placeholder="e.g. I sent $5 by Zaad an hour ago but it is still pending."
        error={error}
      />
      {report.isError ? <Notice tone="danger" title="Something went wrong. Please try again." /> : null}
      <Button type="submit" full loading={report.isPending}>
        Send report
      </Button>
    </form>
  );
}
