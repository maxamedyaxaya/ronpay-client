'use client';

import { useState } from 'react';

import { Button, Card, PageHeader, Pills, QueryView, TextInput, useToast } from '@/components/ui';
import { WithdrawalTable } from '@/components/WithdrawalTable';
import { api } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { useAction, useSettings, useWithdrawals } from '@/lib/hooks';
import { formatUsd, parseUsd } from '@/lib/money';
import type { Settings, WithdrawalStatus } from '@/lib/types';

// Design reference: docs/RoonPay-UI-Design-v1.1.pdf, page 23, plus the commission
// (client request, CLAUDE.md §4.7).
export default function WithdrawalsPage() {
  const [status, setStatus] = useState<WithdrawalStatus>('PENDING');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const q = useWithdrawals(status);
  const settings = useSettings();
  const toast = useToast();
  const approve = useAction(api.approveWithdrawals);
  const c = q.data?.counts;

  return (
    <>
      <PageHeader title="Withdrawals" note="Review, approve and pay out to Zaad, EVC Plus, eDahab and Sahal" />
      {settings.data ? <Rules s={settings.data} /> : null}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <Pills
            label="Status"
            value={status}
            onChange={(s) => {
              setStatus(s);
              setSelected(new Set());
            }}
            options={[
              { key: 'PENDING', label: `Pending · ${c?.PENDING ?? 0}` },
              { key: 'APPROVED', label: `Approved · to pay · ${c?.APPROVED ?? 0}` },
              { key: 'PAID', label: `Paid · ${c?.PAID ?? 0}` },
              { key: 'REJECTED', label: `Rejected · ${c?.REJECTED ?? 0}` },
            ]}
          />
          {status === 'PENDING' ? (
            <Button
              disabled={selected.size === 0}
              loading={approve.isPending}
              onClick={() =>
                approve.mutate([[...selected]], {
                  onSuccess: () => {
                    toast(`Approved ${selected.size} withdrawal${selected.size === 1 ? '' : 's'}`);
                    setSelected(new Set());
                  },
                  onError: (e) => toast(errorText(e), 'danger'),
                })
              }
            >
              Approve selected{selected.size ? ` (${selected.size})` : ''}
            </Button>
          ) : null}
        </div>
        <QueryView query={q} rows={5}>
          {(d) => <WithdrawalTable rows={d.rows} status={status} selectable={status === 'PENDING'} selected={selected} onSelect={setSelected} />}
        </QueryView>
      </Card>
    </>
  );
}

function Rules({ s }: { s: Settings }) {
  const toast = useToast();
  const save = useAction(api.saveSettings);
  const [min, setMin] = useState(formatUsd(s.withdraw.minimum).slice(1));
  const [limit, setLimit] = useState(formatUsd(s.withdraw.dailyLimit).slice(1).replace(/,/g, ''));
  const [hold, setHold] = useState(String(s.withdraw.holdDays));
  const [fee, setFee] = useState(String(s.withdraw.feePercent));
  const [error, setError] = useState<string>();

  const submit = () => {
    const minimum = parseUsd(min);
    const dailyLimit = parseUsd(limit);
    // Commission: up to 2 decimals, kept as a plain number (it is a percent, not money).
    const feeOk = /^\d{1,2}(\.\d{1,2})?$/.test(fee.trim());
    if (!minimum || !dailyLimit || !/^\d+$/.test(hold) || !feeOk) {
      setError('Check the numbers: amounts like 10.00, whole days, and a commission like 5 or 2.5.');
      return;
    }
    setError(undefined);
    save.mutate([{ withdraw: { minimum, dailyLimit, holdDays: Number(hold), feePercent: Number(fee) } }, 'Withdrawal rules'], {
      onSuccess: () => toast('Withdrawal rules saved'),
      onError: (e) => setError(errorText(e)),
    });
  };

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-bold">Withdrawal rules</h2>
          <p className="text-xs text-muted">Members see these on the Withdraw screen before confirming</p>
        </div>
        <Button loading={save.isPending} onClick={submit}>
          Save rules
        </Button>
      </div>
      <div className="grid gap-4 md:grid-cols-4">
        <TextInput label="Minimum withdrawal" prefix="$" inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} hint="Requests below this are blocked" />
        <TextInput label="Daily limit per member" prefix="$" inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} hint="Total a member can withdraw per day" />
        <TextInput label="New-account hold" suffix="days" inputMode="numeric" value={hold} onChange={(e) => setHold(e.target.value)} hint="Wait before a new member can withdraw" />
        <TextInput label="Commission" suffix="%" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} hint="Taken from each withdrawal, rounded down to cents" />
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </Card>
  );
}
