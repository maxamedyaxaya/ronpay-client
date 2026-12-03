'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Download, Search } from 'lucide-react';

import { MemberBadge } from '@/components/MemberBadge';
import { Avatar, Button, Card, Empty, PageHeader, Pills, QueryView, SelectBox, SlotBar, Stat, Table, TextInput, Tier, td, th, tr, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { longDate } from '@/lib/dates';
import { useMembers } from '@/lib/hooks';
import { TIER_NAMES } from '@/lib/labels';
import { formatUsd } from '@/lib/money';
import { TIERS, type MemberFilter, type MemberRow, type TierKey } from '@/lib/types';

/** CSV opens in Excel. Values are quoted so commas in names are safe. */
function toCsv(rows: MemberRow[]) {
  const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const head = ['Name', 'Email', 'Phone', 'Invite code', 'Top package', 'Slots used', 'Wallet (USD)', 'Joined', 'Status'];
  const lines = rows.map((r) =>
    [r.name, r.email, r.phone ?? '', r.inviteCode, r.topTier ? TIER_NAMES[r.topTier] : '', `${r.slotsUsed}/${r.slotsTotal}`, formatUsd(r.balance).replace('$', ''), r.joinedAt.slice(0, 10), r.status + (r.flagged ? ' (flagged)' : '')]
      .map(q)
      .join(','),
  );
  return [head.map(q).join(','), ...lines].join('\r\n');
}

// Design reference: docs/RoonPay-UI-Design-v1.1.pdf, page 17.
export default function UsersPage() {
  const [filter, setFilter] = useState<MemberFilter>('all');
  const [q, setQ] = useState('');
  const [tier, setTier] = useState<TierKey | 'any'>('any');
  const [page, setPage] = useState(0);
  const [exporting, setExporting] = useState(false);
  const toast = useToast();
  const query = useMembers(filter, q, tier, page);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const rows = await api.exportMembers();
      const blob = new Blob(['﻿' + toCsv(rows)], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `roompay-members-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast(`Exported ${rows.length} members`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Users"
        note="Search, review and manage every member"
        right={
          <Button variant="secondary" icon={Download} loading={exporting} onClick={() => void exportCsv()}>
            Export to Excel
          </Button>
        }
      />
      {query.data ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Total users" value={query.data.counts.all} bar="blue" />
          <Stat label="With a package" value={query.data.counts.withPackage} bar="success" />
          <Stat label="Flagged" value={query.data.counts.flagged} bar="gold" />
          <Stat label="Suspended" value={query.data.counts.suspended} bar="danger" />
        </div>
      ) : null}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <Pills
            label="Filter by status"
            value={filter}
            onChange={(f) => {
              setFilter(f);
              setPage(0);
            }}
            options={[
              { key: 'all', label: 'All' },
              { key: 'active', label: 'Active' },
              { key: 'flagged', label: 'Flagged' },
              { key: 'suspended', label: 'Suspended' },
              { key: 'noPackage', label: 'No package' },
            ]}
          />
          <div className="flex flex-wrap gap-2">
            <div className="relative w-64">
              <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted" aria-hidden />
              <TextInput
                aria-label="Search members"
                placeholder="Name, email, phone or code"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(0);
                }}
                className="pl-9"
              />
            </div>
            <SelectBox
              aria-label="Filter by package"
              value={tier}
              onChange={(e) => {
                setTier(e.target.value as TierKey | 'any');
                setPage(0);
              }}
              className="w-44"
            >
              <option value="any">All packages</option>
              {TIERS.map((t) => (
                <option key={t} value={t}>
                  {TIER_NAMES[t]}
                </option>
              ))}
            </SelectBox>
          </div>
        </div>

        <QueryView query={query} rows={8}>
          {(d) =>
            d.rows.length === 0 ? (
              <Empty>No members match.</Empty>
            ) : (
              <>
                <Table label="Members">
                  <thead>
                    <tr>
                      <th className={th}>Member</th>
                      <th className={th}>Package</th>
                      <th className={th}>Link slots used</th>
                      <th className={th}>Wallet</th>
                      <th className={th}>Joined</th>
                      <th className={th}>Status</th>
                      <th className={th}>
                        <span className="sr-only">Open</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.rows.map((m) => (
                      <tr key={m.id} className={`${tr} hover:bg-bg/40`}>
                        <td className={td}>
                          <div className="flex items-center gap-3">
                            <Avatar initials={m.initials} />
                            <div className="min-w-0">
                              <p className="font-bold">{m.name}</p>
                              <p className="truncate text-xs text-muted">{m.phone ?? m.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className={td}>
                          <Tier tier={m.topTier} />
                        </td>
                        <td className={td}>{m.slotsTotal ? <SlotBar used={m.slotsUsed} total={m.slotsTotal} /> : <span className="text-muted">—</span>}</td>
                        <td className={`${td} font-bold tabular-nums`}>{formatUsd(m.balance)}</td>
                        <td className={`${td} text-muted`}>{longDate(m.joinedAt)}</td>
                        <td className={td}><MemberBadge m={m} /></td>
                        <td className={`${td} text-right`}>
                          <Link href={`/users/${m.id}`} className="font-bold text-blue hover:underline" aria-label={`View ${m.name}`}>
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
                <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted">
                  <span>
                    Showing {page * 12 + 1}–{page * 12 + d.rows.length} of {d.total}
                  </span>
                  <div className="flex gap-2">
                    <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                      Previous
                    </Button>
                    <Button size="sm" disabled={(page + 1) * 12 >= d.total} onClick={() => setPage((p) => p + 1)}>
                      Next
                    </Button>
                  </div>
                </div>
              </>
            )
          }
        </QueryView>
      </Card>
    </>
  );
}
