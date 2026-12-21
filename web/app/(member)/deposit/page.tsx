'use client';

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';

import { Button, Card, CopyRow, Field, Notice, PageTitle, PausedPage, QueryView, TextInput } from '@/components/ui';
import { isApiError, type DepositAccounts } from '@/lib/api';
import { useConfig, useIdempotencyKey, useSubmitDeposit } from '@/lib/api/hooks';
import { formatUsd, parseUsd } from '@/lib/money';
import { phonePlaceholder } from '@/lib/labels';

type MethodKey = `mobile:${string}` | `bank:${string}`;

// Same as the app's Deposit (CLAUDE.md §4.3): no receipt upload; stays pending until an admin approves.
export default function DepositPage() {
  const config = useConfig();
  return (
    <QueryView query={config}>
      {(c) =>
        // Paused by the admin (Settings), or no account to pay to: no form, only Contact admin.
        c.features.deposits === false || c.depositAccounts.mobile.length + c.depositAccounts.banks.length === 0 ? (
          <PausedPage title="Deposit" what="Deposits" whatsapp={c.settings.supportWhatsApp} back="/wallet" />
        ) : (
          <Body accounts={c.depositAccounts} minimum={c.deposit.minimum} note={c.notes.deposit} />
        )
      }
    </QueryView>
  );
}

function Body({ accounts, minimum, note }: { accounts: DepositAccounts; minimum: bigint; note: string }) {
  const router = useRouter();
  const submitDeposit = useSubmitDeposit();
  const key = useIdempotencyKey();
  const selectId = useId();

  // The admin can have only mobile money or only banks: start on the first method that exists.
  const methods: MethodKey[] = [...accounts.mobile.map((x) => `mobile:${x.key}` as const), ...accounts.banks.map((x) => `bank:${x.key}` as const)];
  const [chosen, setMethod] = useState<MethodKey>(methods[0]);
  const method = methods.includes(chosen) ? chosen : methods[0];
  const [amount, setAmount] = useState('');
  const [payer, setPayer] = useState('');
  const [payerAccount, setPayerAccount] = useState('');
  const [reference, setReference] = useState('');
  const [errors, setErrors] = useState<{ amount?: string; payer?: string; payerAccount?: string; reference?: string }>({});

  const [kindPart, keyPart] = method.split(':');
  const kind = kindPart === 'bank' ? 'bank' : 'mobile';
  const m = accounts.mobile.find((x) => x.key === keyPart) ?? accounts.mobile[0];
  const b = accounts.banks.find((x) => x.key === keyPart) ?? accounts.banks[0];

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const units = parseUsd(amount);
    // Members type amounts in whole cents (CLAUDE.md §5).
    const cents = /^\$?\d[\d,]*(\.\d{1,2})?$/.test(amount.trim());
    const next = {
      amount: !units || !cents ? 'Enter an amount, for example 25.00' : units < minimum ? `The minimum deposit is ${formatUsd(minimum)}.` : undefined,
      payer: payer.trim() ? undefined : kind === 'mobile' ? 'Enter the number you paid from' : 'Enter your name on the account',
      payerAccount: kind === 'bank' && payerAccount.replace(/\s/g, '').length < 4 ? 'Enter the account number you paid from' : undefined,
      reference: reference.trim() ? undefined : 'Enter the transaction reference',
    };
    setErrors(next);
    if (!units || !cents || next.amount || next.payer || next.payerAccount || next.reference) return;
    submitDeposit.mutate(
      { req: { method, amount: units, payer, payerAccount: kind === 'bank' ? payerAccount : undefined, reference }, key: key.get() },
      {
        onSuccess: ({ id }) => {
          key.renew();
          router.replace(`/wallet/${id}?fresh=1`);
        },
        onError: (err) => {
          key.renew();
          if (isApiError(err) && err.code === 'DUPLICATE_REFERENCE') setErrors({ reference: 'This reference was already sent. Check your wallet history.' });
          if (isApiError(err) && err.code === 'BELOW_MINIMUM') setErrors({ amount: `The minimum deposit is ${formatUsd((err.details.minimum as bigint) ?? minimum)}.` });
        },
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <PageTitle title="Deposit" back="/wallet" />

      <Field label="Payment method" htmlFor={selectId}>
        <select
          id={selectId}
          value={method}
          onChange={(e) => setMethod(e.target.value as MethodKey)}
          className="h-12 w-full cursor-pointer rounded-2xl border border-border bg-bg px-4 text-[15px] outline-none focus:border-blue focus:ring-2 focus:ring-blue/25"
        >
          {accounts.mobile.length ? (
            <optgroup label="Mobile money">
              {accounts.mobile.map((x) => (
                <option key={x.key} value={`mobile:${x.key}`}>
                  {x.name}
                </option>
              ))}
            </optgroup>
          ) : null}
          {accounts.banks.length ? (
            <optgroup label="Bank transfer">
              {accounts.banks.map((x) => (
                <option key={x.key} value={`bank:${x.key}`}>
                  {x.key === 'other' ? 'Other bank' : x.name}
                </option>
              ))}
            </optgroup>
          ) : null}
        </select>
      </Field>

      <Card className="px-4 pb-1 pt-3">
        <p className="text-[11px] font-bold uppercase tracking-widest text-blue">{kind === 'mobile' ? 'Send to this number' : 'Transfer to this account'}</p>
        {kind === 'mobile' ? (
          <>
            <CopyRow label="Merchant number" value={m.merchant} mono />
            <CopyRow label="Name" value={m.merchantName} divider={false} />
          </>
        ) : (
          <>
            <div className="border-b border-border py-2.5">
              <p className="text-[11px] text-muted">Bank</p>
              <p className="text-[15px] font-bold">{b.key === 'other' ? 'Other bank' : b.name}</p>
            </div>
            <CopyRow label="Account name" value={b.accountName} />
            <CopyRow label="Account number" value={b.accountNumber} mono />
            <div className="py-2.5">
              <p className="text-[11px] text-muted">Branch</p>
              <p className="text-[15px] font-bold">{b.branch}</p>
            </div>
          </>
        )}
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput label="Amount (USD)" prefix="$" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="25.00" hint={`Minimum ${formatUsd(minimum)}`} error={errors.amount} />
        <TextInput
          label={kind === 'mobile' ? 'Your phone number' : 'Your name on the account'}
          inputMode={kind === 'mobile' ? 'tel' : 'text'}
          value={payer}
          onChange={(e) => setPayer(e.target.value)}
          placeholder={kind === 'mobile' ? phonePlaceholder(m.name) : 'Name on the bank account'}
          error={errors.payer}
        />
      </div>
      {kind === 'bank' ? (
        <TextInput
          label="Your account number"
          mono
          inputMode="numeric"
          value={payerAccount}
          onChange={(e) => setPayerAccount(e.target.value)}
          placeholder="The account you paid from"
          hint="So our team can find your transfer quickly."
          maxLength={34}
          error={errors.payerAccount}
        />
      ) : null}
      <TextInput
        label="Transaction reference"
        mono
        autoCapitalize="characters"
        value={reference}
        onChange={(e) => setReference(e.target.value)}
        placeholder={kind === 'mobile' ? 'From your payment SMS' : 'Bank transfer reference'}
        error={errors.reference}
      />

      {/* The admin's message (CLAUDE.md §4.3). */}
      <Notice tone="warning" title={note} />
      {submitDeposit.isError && !(isApiError(submitDeposit.error) && submitDeposit.error.code === 'DUPLICATE_REFERENCE') ? (
        <Notice tone="danger" title="Something went wrong. Please try again." />
      ) : null}
      <Button type="submit" full loading={submitDeposit.isPending}>
        I have sent the money
      </Button>
    </form>
  );
}
