'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';

import { Badge, Button, Card, CardHeader, Dialog, Empty, Notice, PageHeader, Pills, PromptDialog, QueryView, SelectBox, Stat, Table, TextArea, TextInput, Toggle, cn, td, th, tr, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { waited, when } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { useAction, useDeposits, useMethods, useSettings } from '@/lib/hooks';
import { useNow } from '@/lib/useNow';
import { formatUsd, parseUsd } from '@/lib/money';
import type { DepositRow, DepositStatus, PaymentMethod, Settings } from '@/lib/types';

// Design reference: docs/RoonPay-UI-Design-v1.1.pdf, page 22, without receipts (members don't
// upload one, CLAUDE.md §4.3) and in English only.
export default function DepositsPage() {
  const [status, setStatus] = useState<DepositStatus | 'ALL'>('PENDING');
  const q = useDeposits(status);
  const settings = useSettings();
  return (
    <>
      <PageHeader title="Deposits" note="Check each payment in your mobile money or bank statement, then approve it to add the money to the member’s wallet." />
      {q.data ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Waiting for approval" value={q.data.stats.waiting} note={`${formatUsd(q.data.stats.waitingTotal)} total`} tone="gold" />
          <Stat label="Approved today" value={formatUsd(q.data.stats.approvedToday)} note={`${q.data.stats.approvedTodayCount} added to wallets`} tone="success" />
          <Stat label="Average approval time" value={`${q.data.stats.avgMinutes} min`} note="Promise shown to members: 30 min" />
          <Stat label="Rejected today" value={q.data.stats.rejectedToday} />
        </div>
      ) : null}
      <Card>
        <CardHeader
          title="Deposit requests"
          note="Waiting more than 30 minutes is shown in red."
          right={
            <Pills
              label="Status"
              value={status}
              onChange={setStatus}
              options={[
                { key: 'PENDING', label: 'Waiting' },
                { key: 'APPROVED', label: 'Approved' },
                { key: 'REJECTED', label: 'Rejected' },
                { key: 'ALL', label: 'All' },
              ]}
            />
          }
        />
        <QueryView query={q} rows={5}>
          {(d) => <Requests rows={d.rows} />}
        </QueryView>
      </Card>
      <div className="grid gap-4 xl:grid-cols-2">
        <Methods />
        {settings.data ? <Messages s={settings.data} /> : null}
      </div>
    </>
  );
}

function Requests({ rows }: { rows: DepositRow[] }) {
  const toast = useToast();
  const decide = useAction(api.decideDeposit);
  const decideMany = useAction(api.decideDeposits);
  const [rejecting, setRejecting] = useState<DepositRow | null>(null);
  const [rejectAll, setRejectAll] = useState(false);
  const [approveAll, setApproveAll] = useState(false);
  const now = useNow();
  const pending = rows.filter((d) => d.status === 'PENDING');
  const pendingTotal = pending.reduce((n, d) => n + d.amount, 0n);
  if (rows.length === 0) return <Empty>No deposits here.</Empty>;
  return (
    <>
      {pending.length > 1 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <p className="text-sm text-muted">
            {pending.length} waiting · <b className="text-ink">{formatUsd(pendingTotal)}</b>
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant="danger" onClick={() => setRejectAll(true)}>
              Reject all
            </Button>
            <Button size="sm" variant="success" onClick={() => setApproveAll(true)}>
              Approve all
            </Button>
          </div>
        </div>
      ) : null}
      <Table label="Deposit requests">
        <thead>
          <tr>
            <th className={th}>Member</th>
            <th className={th}>Sent with</th>
            <th className={th}>Amount</th>
            <th className={th}>Sent from</th>
            <th className={th}>Reference</th>
            <th className={th}>Waiting</th>
            <th className={`${th} text-right`}>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => {
            const late = d.status === 'PENDING' && now - new Date(d.at).getTime() > 30 * 60_000;
            return (
              <tr key={d.id} className={tr}>
                <td className={td}>
                  <Link href={`/users/${d.member.id}`} className="font-bold hover:text-blue">
                    {d.member.name}
                  </Link>
                </td>
                <td className={td}>
                  <span className="inline-flex items-center gap-2">
                    <span className={cn('flex size-7 items-center justify-center rounded-lg text-[10px] font-bold', d.kind === 'bank' ? 'bg-success/20 text-success' : 'bg-blue/20 text-blue')}>{d.methodShort}</span>
                    {d.method}
                  </span>
                </td>
                <td className={`${td} font-bold tabular-nums`}>{formatUsd(d.amount)}</td>
                <td className={td}>
                  <p>{d.payer}</p>
                  {d.payerAccount ? <p className="font-mono text-xs text-muted">Account {d.payerAccount}</p> : null}
                </td>
                <td className={`${td} font-mono text-xs`}>{d.ref}</td>
                <td className={cn(td, late ? 'font-bold text-danger' : 'text-muted')}>{d.status === 'PENDING' ? waited(d.at) : when(d.at)}</td>
                <td className={`${td} text-right`}>
                  {d.status === 'PENDING' ? (
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="danger" onClick={() => setRejecting(d)}>
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="success"
                        loading={decide.isPending && decide.variables?.[0] === d.id}
                        onClick={() =>
                          decide.mutate([d.id, 'approve'], {
                            onSuccess: () => toast(`${formatUsd(d.amount)} added to ${d.member.name}’s wallet`),
                            onError: (e) => toast(errorText(e), 'danger'),
                          })
                        }
                      >
                        Approve
                      </Button>
                    </div>
                  ) : d.status === 'APPROVED' ? (
                    <span className="text-xs font-bold text-success">Approved · added to wallet</span>
                  ) : (
                    <span className="text-xs text-danger" title={d.reason ?? ''}>
                      Rejected · {d.reason}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      <PromptDialog
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title="Reject deposit"
        intro={rejecting ? <>Nothing is added to {rejecting.member.name}’s wallet. They will see your reason.</> : null}
        label="Reason"
        placeholder="e.g. Reference not found in the Zaad statement."
        confirm="Reject"
        danger
        run={(reason) => api.decideDeposit(rejecting!.id, 'reject', reason)}
      />
      <PromptDialog
        open={rejectAll}
        onClose={() => setRejectAll(false)}
        title={`Reject ${pending.length} deposits`}
        intro={<>Nothing is added to any wallet. Every member will see this reason.</>}
        label="Reason"
        placeholder="e.g. Reference not found in the statement."
        confirm="Reject all"
        danger
        run={(reason) => api.decideDeposits(pending.map((d) => d.id), 'reject', reason)}
      />
      <Dialog
        open={approveAll}
        onClose={() => setApproveAll(false)}
        title={`Approve ${pending.length} deposits`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setApproveAll(false)}>
              Cancel
            </Button>
            <Button
              variant="success"
              loading={decideMany.isPending}
              onClick={() =>
                decideMany.mutate([pending.map((d) => d.id), 'approve'], {
                  onSuccess: () => {
                    toast(`${formatUsd(pendingTotal)} added to ${pending.length} wallets`);
                    setApproveAll(false);
                  },
                  onError: (e) => toast(errorText(e), 'danger'),
                })
              }
            >
              Approve all
            </Button>
          </>
        }
      >
        <Notice>
          This adds <b>{formatUsd(pendingTotal)}</b> to {pending.length} members’ wallets. Only approve payments you found in your mobile money or bank statements.
        </Notice>
      </Dialog>
    </>
  );
}

const blank: PaymentMethod = { id: '', kind: 'mobile', name: '', short: '', accountName: 'RoomPay Ltd', number: '', branch: '', enabled: true };

/** Where members send money: shown on the app's Deposit screen. */
function Methods() {
  const q = useMethods();
  const toast = useToast();
  const save = useAction(api.saveMethod);
  const [edit, setEdit] = useState<PaymentMethod | null>(null);
  const [error, setError] = useState<string>();

  return (
    <Card>
      <CardHeader
        title="Where members send money"
        note="Shown on the member’s Deposit screen"
        right={
          <Button size="sm" variant="secondary" icon={Plus} onClick={() => setEdit({ ...blank })}>
            Add method
          </Button>
        }
      />
      <QueryView query={q}>
        {(list) => (
          <ul className="flex flex-col gap-2 p-4">
            {list.map((m) => (
              <li key={m.id} className="flex items-center gap-3 rounded-2xl border border-border bg-bg/50 px-3 py-2.5">
                <span className={cn('flex size-9 items-center justify-center rounded-xl text-xs font-bold', m.kind === 'bank' ? 'bg-success/20 text-success' : 'bg-blue/20 text-blue')}>{m.short}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">
                    {m.name} {m.kind === 'bank' ? <Badge>Bank</Badge> : null}
                  </p>
                  <p className="truncate font-mono text-xs text-muted">
                    {m.kind === 'bank' ? `${m.accountName} · ${m.number}` : m.number}
                  </p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => setEdit({ ...m })}>
                  Edit
                </Button>
                <Toggle
                  label={`Show ${m.name} to members`}
                  checked={m.enabled}
                  onChange={(v) => save.mutate([{ ...m, enabled: v }], { onSuccess: () => toast(v ? `${m.name} is shown` : `${m.name} is hidden`), onError: (e) => toast(errorText(e), 'danger') })}
                />
              </li>
            ))}
          </ul>
        )}
      </QueryView>
      <Dialog
        open={!!edit}
        onClose={() => {
          setEdit(null);
          setError(undefined);
        }}
        title={edit?.id ? `Edit ${edit.name}` : 'Add a payment method'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEdit(null)}>
              Cancel
            </Button>
            <Button
              loading={save.isPending}
              onClick={() =>
                edit &&
                save.mutate([edit], {
                  onSuccess: () => {
                    toast('Saved');
                    setEdit(null);
                    setError(undefined);
                  },
                  onError: (e) => setError(errorText(e)),
                })
              }
            >
              Save
            </Button>
          </>
        }
      >
        {edit ? (
          <>
            {!edit.id ? (
              <SelectBox label="Type" value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value as PaymentMethod['kind'] })}>
                <option value="mobile">Mobile money</option>
                <option value="bank">Bank transfer</option>
              </SelectBox>
            ) : null}
            <div className="grid grid-cols-[1fr_90px] gap-3">
              <TextInput label="Name" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
              <TextInput label="Short" maxLength={3} value={edit.short} onChange={(e) => setEdit({ ...edit, short: e.target.value })} />
            </div>
            <TextInput label="Account name" value={edit.accountName} onChange={(e) => setEdit({ ...edit, accountName: e.target.value })} />
            <TextInput label={edit.kind === 'bank' ? 'Account number' : 'Merchant number'} value={edit.number} onChange={(e) => setEdit({ ...edit, number: e.target.value })} className="font-mono" />
            {edit.kind === 'bank' ? <TextInput label="Branch" value={edit.branch} onChange={(e) => setEdit({ ...edit, branch: e.target.value })} /> : null}
            {error ? (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            ) : null}
          </>
        ) : null}
      </Dialog>
    </Card>
  );
}

/** The small time notes under the Deposit and Withdraw forms (admin-editable, CLAUDE.md §4.3, §4.7). */
function Messages({ s }: { s: Settings }) {
  const toast = useToast();
  const [deposit, setDeposit] = useState(s.notes.deposit);
  const [withdraw, setWithdraw] = useState(s.notes.withdraw);
  const [min, setMin] = useState(formatUsd(s.depositMinimum).slice(1).replace(/,/g, ''));
  const [minError, setMinError] = useState<string>();
  const save = useAction(api.saveSettings);
  const saveMin = useAction(api.saveSettings);
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div>
        <h2 className="text-[15px] font-bold">Minimum deposit</h2>
        <p className="text-xs text-muted">Members can’t send a deposit below this amount</p>
      </div>
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <TextInput label="Minimum deposit" prefix="$" inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value.replace(/[^0-9.]/g, ''))} error={minError} />
        </div>
        <Button
          loading={saveMin.isPending}
          onClick={() => {
            const units = parseUsd(min);
            if (!units) return setMinError('Enter an amount like 1.00');
            setMinError(undefined);
            saveMin.mutate([{ depositMinimum: units }, 'Minimum deposit'], { onSuccess: () => toast('Minimum deposit saved'), onError: (e) => setMinError(errorText(e)) });
          }}
        >
          Save
        </Button>
      </div>
      <div className="border-t border-border pt-4">
        <h2 className="text-[15px] font-bold">Messages shown to members</h2>
        <p className="text-xs text-muted">The small time note under the Deposit and Withdraw forms</p>
      </div>
      <TextArea label="Deposit message" value={deposit} onChange={(e) => setDeposit(e.target.value)} />
      <Notice>{deposit || '…'}</Notice>
      <TextArea label="Withdrawal message" value={withdraw} onChange={(e) => setWithdraw(e.target.value)} />
      <Notice>{withdraw || '…'}</Notice>
      <Button
        loading={save.isPending}
        disabled={deposit.trim().length < 10 || withdraw.trim().length < 10}
        onClick={() => save.mutate([{ notes: { deposit: deposit.trim(), withdraw: withdraw.trim() } }, 'Member messages'], { onSuccess: () => toast('Messages saved'), onError: (e) => toast(errorText(e), 'danger') })}
      >
        Save messages
      </Button>
    </Card>
  );
}
