'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus } from 'lucide-react';

import { Button, Card, CardHeader, Dialog, PageHeader, Pills, PromptDialog, QueryView, TextInput, Toggle, useToast } from '@/components/ui';
import { WithdrawalTable } from '@/components/WithdrawalTable';
import { api } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { useAction, useSettings, useWithdrawMethods, useWithdrawals } from '@/lib/hooks';
import { formatUsd, parseUsd } from '@/lib/money';
import type { Settings, WithdrawMethod, WithdrawalStatus } from '@/lib/types';

// Design reference: docs/RoonPay-UI-Design-v1.1.pdf, page 23, plus the commission
// (client request, CLAUDE.md §4.7), the withdraw methods list and approve / reject all.
export default function WithdrawalsPage() {
  const [status, setStatus] = useState<WithdrawalStatus>('PENDING');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [rejecting, setRejecting] = useState<string[] | null>(null);
  const q = useWithdrawals(status);
  const settings = useSettings();
  const toast = useToast();
  const approve = useAction(api.approveWithdrawals);
  const c = q.data?.counts;
  const rows = q.data?.rows ?? [];
  // The buttons act on the ticked rows, or on every row in this tab when none is ticked.
  const target = selected.size ? [...selected] : rows.map((r) => r.id);
  const which = selected.size ? `selected (${selected.size})` : `all (${rows.length})`;
  const canReject = status === 'PENDING' || status === 'APPROVED';

  return (
    <>
      <PageHeader title="Withdrawals" note="Review, approve and pay out to the methods members pick" />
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
          {canReject && rows.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="danger" onClick={() => setRejecting(target)}>
                Reject {which}
              </Button>
              {status === 'PENDING' ? (
                <Button
                  variant="success"
                  loading={approve.isPending}
                  onClick={() =>
                    approve.mutate([target], {
                      onSuccess: () => {
                        toast(`Approved ${target.length} withdrawal${target.length === 1 ? '' : 's'}`);
                        setSelected(new Set());
                      },
                      onError: (e) => toast(errorText(e), 'danger'),
                    })
                  }
                >
                  Approve {which}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
        <QueryView query={q} rows={5}>
          {(d) => <WithdrawalTable rows={d.rows} status={status} selectable={canReject} selected={selected} onSelect={setSelected} />}
        </QueryView>
      </Card>
      <PromptDialog
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title={`Reject ${rejecting?.length ?? 0} withdrawal${rejecting?.length === 1 ? '' : 's'}`}
        intro={<>Each member gets the full amount back, commission included. They will all see this reason.</>}
        label="Reason"
        placeholder="e.g. The number could not receive the payment."
        confirm="Reject"
        danger
        run={async (reason) => {
          await api.rejectWithdrawals(rejecting!, reason);
          setSelected(new Set());
        }}
      />
      <Methods />
    </>
  );
}

/** Where members can be paid (§4.7). Members only see the methods that are on. */
function Methods() {
  const q = useWithdrawMethods();
  const toast = useToast();
  const save = useAction(api.saveWithdrawMethod);
  const move = useAction(api.moveWithdrawMethod);
  const [edit, setEdit] = useState<WithdrawMethod | null>(null);
  const [error, setError] = useState<string>();
  const close = () => {
    setEdit(null);
    setError(undefined);
  };

  return (
    <Card>
      <CardHeader
        title="Withdraw methods"
        note="Members pick one of these for their withdrawal number. Turning one off stops withdrawals to it until the member picks another."
        right={
          <Button size="sm" variant="secondary" icon={Plus} onClick={() => setEdit({ id: '', name: '', enabled: true })}>
            Add method
          </Button>
        }
      />
      <QueryView query={q}>
        {(list) => (
          <ul className="grid gap-2 p-4 md:grid-cols-2">
            {list.map((m, i) => (
              <li key={m.id} className="flex items-center gap-3 rounded-2xl border border-border bg-bg/50 px-3 py-2.5">
                <div className="flex flex-col">
                  <button type="button" aria-label={`Move ${m.name} up`} disabled={i === 0 || move.isPending} onClick={() => move.mutate([m.id, -1])} className="rounded p-0.5 text-muted hover:text-ink disabled:opacity-30">
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${m.name} down`}
                    disabled={i === list.length - 1 || move.isPending}
                    onClick={() => move.mutate([m.id, 1])}
                    className="rounded p-0.5 text-muted hover:text-ink disabled:opacity-30"
                  >
                    <ArrowDown size={14} />
                  </button>
                </div>
                <p className="min-w-0 flex-1 truncate text-sm font-bold">{m.name}</p>
                <Button size="sm" variant="secondary" onClick={() => setEdit({ ...m })}>
                  Rename
                </Button>
                <Toggle
                  label={`Let members withdraw to ${m.name}`}
                  checked={m.enabled}
                  onChange={(v) => save.mutate([{ ...m, enabled: v }], { onSuccess: () => toast(v ? `${m.name} is on` : `${m.name} is off`), onError: (e) => toast(errorText(e), 'danger') })}
                />
              </li>
            ))}
          </ul>
        )}
      </QueryView>
      <Dialog
        open={!!edit}
        onClose={close}
        title={edit?.id ? `Rename ${edit.name}` : 'Add a withdraw method'}
        footer={
          <>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button loading={save.isPending} onClick={() => edit && save.mutate([edit], { onSuccess: () => (toast('Saved'), close()), onError: (e) => setError(errorText(e)) })}>
              Save
            </Button>
          </>
        }
      >
        {edit ? (
          <>
            <TextInput label="Name members see" placeholder="e.g. Golis Pay" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} error={error} />
            {edit.id ? <p className="text-xs text-muted">Members who use this method keep their number; only the name changes.</p> : null}
          </>
        ) : null}
      </Dialog>
    </Card>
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
