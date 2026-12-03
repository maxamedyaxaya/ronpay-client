'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';

import { Badge, Card, Empty, PageHeader, Pills, QueryView, Stat, Table, TextInput, Tier, td, th, tr } from '@/components/ui';
import { when } from '@/lib/dates';
import { usePurchases, useRewards } from '@/lib/hooks';
import { useNow } from '@/lib/useNow';
import { formatUsd } from '@/lib/money';

// Design reference: docs/RoonPay-UI-Design-v1.1.pdf, page 21. Packages are paid only from the
// wallet (CLAUDE.md §4.4), so there are no failed card payments to show.
export default function PurchasesPage() {
  const [tab, setTab] = useState<'purchases' | 'rewards'>('purchases');
  const [q, setQ] = useState('');
  const purchases = usePurchases(q);
  const rewards = useRewards();
  const weekAgo = useNow() - 7 * 86_400_000;
  const week = purchases.data?.filter((p) => new Date(p.at).getTime() >= weekAgo) ?? [];
  const weekRewards = rewards.data?.filter((r) => new Date(r.at).getTime() >= weekAgo) ?? [];

  return (
    <>
      <PageHeader title="Purchases & rewards" note="Packages are bought from the member’s wallet balance. Each purchase can pay an invite or package-link reward." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Sold this week" value={formatUsd(week.reduce((s, p) => s + p.price, 0n))} note={`${week.length} packages`} tone="success" />
        <Stat label="Through package links" value={week.filter((p) => p.linkOwner).length} note="This week" />
        <Stat label="Link rewards this week" value={formatUsd(weekRewards.filter((r) => r.kind === 'PACKAGE_LINK_REWARD').reduce((s, r) => s + r.amount, 0n))} />
        <Stat label="Invite rewards this week" value={formatUsd(weekRewards.filter((r) => r.kind === 'REFERRAL_REWARD').reduce((s, r) => s + r.amount, 0n))} />
      </div>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <Pills
            label="Show"
            value={tab}
            onChange={setTab}
            options={[
              { key: 'purchases', label: 'Purchases' },
              { key: 'rewards', label: 'Rewards paid' },
            ]}
          />
          {tab === 'purchases' ? (
            <div className="relative w-64">
              <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted" aria-hidden />
              <TextInput aria-label="Search purchases" placeholder="Member or reference" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
            </div>
          ) : null}
        </div>
        {tab === 'purchases' ? (
          <QueryView query={purchases} rows={8}>
            {(rows) =>
              rows.length === 0 ? (
                <Empty>No purchases match.</Empty>
              ) : (
                <Table label="Purchases">
                  <thead>
                    <tr>
                      <th className={th}>Reference</th>
                      <th className={th}>Member</th>
                      <th className={th}>Package</th>
                      <th className={th}>Amount</th>
                      <th className={th}>Paid from</th>
                      <th className={th}>Reward to</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 80).map((p) => (
                      <tr key={p.id} className={tr}>
                        <td className={td}>
                          <p className="font-mono text-xs">{p.ref}</p>
                          <p className="text-xs text-muted">{when(p.at)}</p>
                        </td>
                        <td className={td}>
                          <Link href={`/users/${p.member.id}`} className="font-semibold hover:text-blue">
                            {p.member.name}
                          </Link>
                        </td>
                        <td className={td}>
                          <Tier tier={p.tier} />
                        </td>
                        <td className={`${td} font-bold tabular-nums`}>{formatUsd(p.price)}</td>
                        <td className={`${td} text-muted`}>Wallet balance</td>
                        <td className={td}>
                          {p.linkOwner ? (
                            <span>
                              <Link href={`/users/${p.linkOwner.id}`} className="font-semibold hover:text-blue">
                                {p.linkOwner.name}
                              </Link>{' '}
                              <span className="text-xs text-success">+{formatUsd(p.linkOwner.reward)} link</span>
                            </span>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )
            }
          </QueryView>
        ) : (
          <QueryView query={rewards} rows={8}>
            {(rows) => (
              <Table label="Rewards paid">
                <thead>
                  <tr>
                    <th className={th}>When</th>
                    <th className={th}>Kind</th>
                    <th className={th}>Paid to</th>
                    <th className={th}>Because of</th>
                    <th className={`${th} text-right`}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 80).map((r) => (
                    <tr key={r.id} className={tr}>
                      <td className={`${td} text-muted`}>{when(r.at)}</td>
                      <td className={td}>{r.kind === 'PACKAGE_LINK_REWARD' ? <Badge tone="violet">Package link</Badge> : <Badge tone="blue">Invite</Badge>}</td>
                      <td className={td}>
                        <Link href={`/users/${r.to.id}`} className="font-semibold hover:text-blue">
                          {r.to.name}
                        </Link>
                      </td>
                      <td className={`${td} text-muted`}>{r.from} bought a package</td>
                      <td className={`${td} text-right font-bold tabular-nums text-success`}>+{formatUsd(r.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </QueryView>
        )}
      </Card>
    </>
  );
}
