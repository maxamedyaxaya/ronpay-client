'use client';

import { useState } from 'react';
import Link from 'next/link';

import { Button, Empty, PromptDialog, Table, td, th, tr, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { waited, when } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { useAction } from '@/lib/hooks';
import { formatUsd } from '@/lib/money';
import type { WithdrawalRow, WithdrawalStatus } from '@/lib/types';

/**
 * Withdrawal requests with the right buttons for their status:
 * PENDING → Approve / Reject · APPROVED → Mark paid / Reject · PAID, REJECTED → read only.
 * Amount, commission and what the member receives are all shown (CLAUDE.md §4.7).
 */
export function WithdrawalTable({
  rows,
  status,
  selectable,
  selected,
  onSelect,
}: {
  rows: WithdrawalRow[];
  status: WithdrawalStatus;
  selectable?: boolean;
  selected?: Set<string>;
  onSelect?: (s: Set<string>) => void;
}) {
  const toast = useToast();
  const approve = useAction(api.approveWithdrawals);
  const [rejecting, setRejecting] = useState<WithdrawalRow | null>(null);
  const [paying, setPaying] = useState<WithdrawalRow | null>(null);

  if (rows.length === 0) return <Empty>Nothing here right now.</Empty>;

  const allChecked = !!selected && rows.every((r) => selected.has(r.id));
  const toggle = (id: string) => {
    const s = new Set(selected);
    if (s.has(id)) s.delete(id);
    else s.add(id);
    onSelect?.(s);
  };

  return (
    <>
      <Table label="Withdrawal requests">
        <thead>
          <tr>
            {selectable ? (
              <th className={th}>
                <input
                  type="checkbox"
                  aria-label="Select all"
                  checked={allChecked}
                  onChange={() => onSelect?.(allChecked ? new Set() : new Set(rows.map((r) => r.id)))}
                  className="size-4 accent-primary"
                />
              </th>
            ) : null}
            <th className={th}>Member</th>
            <th className={th}>Send to</th>
            <th className={th}>Amount</th>
            <th className={th}>Commission</th>
            <th className={th}>They receive</th>
            <th className={th}>{status === 'PENDING' ? 'Waiting' : 'Requested'}</th>
            <th className={`${th} text-right`}>{status === 'PAID' ? 'Payout ref' : status === 'REJECTED' ? 'Reason' : 'Action'}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((w) => (
            <tr key={w.id} className={tr}>
              {selectable ? (
                <td className={td}>
                  <input type="checkbox" aria-label={`Select ${w.member.name}`} checked={selected?.has(w.id) ?? false} onChange={() => toggle(w.id)} className="size-4 accent-primary" />
                </td>
              ) : null}
              <td className={td}>
                <Link href={`/users/${w.member.id}`} className="font-bold hover:text-blue">
                  {w.member.name}
                </Link>
                <p className="text-xs text-muted">Balance after: {formatUsd(w.balanceAfter)}</p>
              </td>
              <td className={td}>
                <p>{w.method}</p>
                <p className="font-mono text-xs text-muted">{w.number}</p>
              </td>
              <td className={`${td} font-bold tabular-nums`}>{formatUsd(w.amount)}</td>
              <td className={`${td} tabular-nums text-muted`}>{w.fee > 0n ? `−${formatUsd(w.fee)}` : formatUsd(0n)}</td>
              <td className={`${td} font-bold tabular-nums text-success`}>{formatUsd(w.receive)}</td>
              <td className={`${td} text-muted`}>{status === 'PENDING' ? `${waited(w.at)} ago` : when(w.at)}</td>
              <td className={`${td} text-right`}>
                {status === 'PENDING' ? (
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="danger" onClick={() => setRejecting(w)}>
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      variant="success"
                      loading={approve.isPending && approve.variables?.[0]?.[0] === w.id}
                      onClick={() =>
                        approve.mutate([[w.id]], {
                          onSuccess: () => toast(`Approved ${w.member.name}’s withdrawal`),
                          onError: (e) => toast(errorText(e), 'danger'),
                        })
                      }
                    >
                      Approve
                    </Button>
                  </div>
                ) : status === 'APPROVED' ? (
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="danger" onClick={() => setRejecting(w)}>
                      Reject
                    </Button>
                    <Button size="sm" onClick={() => setPaying(w)}>
                      Mark paid
                    </Button>
                  </div>
                ) : status === 'PAID' ? (
                  <span className="font-mono text-xs">{w.payoutRef}</span>
                ) : (
                  <span className="text-xs text-muted">{w.reason}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      <PromptDialog
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        title="Reject withdrawal"
        intro={
          rejecting ? (
            <>
              <b>{formatUsd(rejecting.amount)}</b> (commission included) goes back to {rejecting.member.name}’s wallet. They will see your reason.
            </>
          ) : null
        }
        label="Reason"
        placeholder="e.g. The number does not match the account name."
        confirm="Reject"
        danger
        run={(reason) => api.rejectWithdrawal(rejecting!.id, reason)}
      />
      <PromptDialog
        open={!!paying}
        onClose={() => setPaying(null)}
        title="Mark as paid"
        intro={
          paying ? (
            <>
              Send <b>{formatUsd(paying.receive)}</b> to {paying.method} <span className="font-mono">{paying.number}</span>, then enter the reference from {paying.method}. The member gets it in a
              notification.
            </>
          ) : null
        }
        label="Payout reference"
        placeholder="e.g. TX482913"
        confirm="Mark paid"
        multiline={false}
        run={(ref) => api.payWithdrawal(paying!.id, ref)}
      />
    </>
  );
}

