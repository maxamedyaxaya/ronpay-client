'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Minus, Plus, Search } from 'lucide-react';

import { Badge, Button, Card, Empty, PageHeader, PromptDialog, QueryView, TextInput, Tier, cn, th } from '@/components/ui';
import { api } from '@/lib/api';
import { shortDate } from '@/lib/dates';
import { useTree } from '@/lib/hooks';
import type { FraudAlert, TreeNode } from '@/lib/types';

// Design reference: docs/RoonPay-UI-Design-v1.1.pdf, page 19.
export default function ReferralsPage() {
  const q = useTree();
  return (
    <>
      <QueryView query={q} rows={10}>
        {(d) => <Tree roots={d.roots} alerts={d.alerts} />}
      </QueryView>
    </>
  );
}

/** Every node, with the ids of everyone above it. */
function flatten(roots: TreeNode[]) {
  const out = new Map<string, { node: TreeNode; parents: string[] }>();
  const walk = (n: TreeNode, parents: string[]) => {
    out.set(n.id, { node: n, parents });
    n.children.forEach((c) => walk(c, [...parents, n.id]));
  };
  roots.forEach((r) => walk(r, []));
  return out;
}

const teamSize = (n: TreeNode): number => n.children.reduce((s, c) => s + 1 + teamSize(c), 0);

function Tree({ roots, alerts }: { roots: TreeNode[]; alerts: FraudAlert[] }) {
  const all = useMemo(() => flatten(roots), [roots]);
  // Start with the member from ?focus=<id> (opened from a member page), or else the first flagged
  // account, opened and selected. This only renders in the browser, after the data has loaded.
  const [start] = useState(() => {
    const focus = new URLSearchParams(window.location.search).get('focus');
    return (focus ? all.get(focus) : undefined) ?? [...all.values()].find((x) => x.node.flagged && !x.node.name.startsWith('Account'));
  });
  const [open, setOpen] = useState<Set<string>>(() => new Set([...roots.map((r) => r.id), ...(start ? [...start.parents, start.node.id] : [])]));
  const [selected, setSelected] = useState<string | null>(start?.node.id ?? null);
  const [q, setQ] = useState('');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [suspending, setSuspending] = useState(false);


  const needle = q.trim().toLowerCase();
  // Searching or "flagged only" shows the matches with the path above them.
  const visibleIds = useMemo(() => {
    if (!needle && !flaggedOnly) return null;
    const ids = new Set<string>();
    for (const { node, parents } of all.values()) {
      const hit = (!needle || node.name.toLowerCase().includes(needle) || node.code.toLowerCase().includes(needle)) && (!flaggedOnly || !!node.flagged);
      if (hit) [...parents, node.id].forEach((i) => ids.add(i));
    }
    return ids;
  }, [all, needle, flaggedOnly]);

  const sel = selected ? all.get(selected)?.node : undefined;
  const inviter = selected ? all.get(all.get(selected)?.parents.at(-1) ?? '')?.node : undefined;

  const rows: { node: TreeNode; depth: number }[] = [];
  const walk = (n: TreeNode, depth: number) => {
    if (visibleIds && !visibleIds.has(n.id)) return;
    rows.push({ node: n, depth });
    if (visibleIds || open.has(n.id)) n.children.forEach((c) => walk(c, depth + 1));
  };
  roots.forEach((r) => walk(r, 0));

  const toggle = (id: string) =>
    setOpen((o) => {
      const s = new Set(o);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });

  return (
    <>
      <PageHeader
        title="Referral tree"
        note="Who invited whom — spot suspicious chains before paying out"
        right={
          <>
            <div className="relative w-64">
              <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted" aria-hidden />
              <TextInput aria-label="Find member or code" placeholder="Find member or invite code" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
            </div>
            <Button variant={flaggedOnly ? 'primary' : 'secondary'} aria-pressed={flaggedOnly} onClick={() => setFlaggedOnly((v) => !v)}>
              Show flagged only
            </Button>
          </>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <div className="min-w-[640px]" role="tree" aria-label="Referral tree">
              <div className="grid grid-cols-[1fr_140px_70px_80px] border-b border-border">
                <span className={th}>Member</span>
                <span className={th}>Package</span>
                <span className={th}>Paid</span>
                <span className={th}>Joined</span>
              </div>
              {rows.length === 0 ? <Empty>No members match.</Empty> : null}
              {rows.map(({ node: n, depth }) => (
                <div
                  key={n.id}
                  role="treeitem"
                  aria-level={depth + 1}
                  aria-expanded={n.children.length ? open.has(n.id) || !!visibleIds : undefined}
                  aria-selected={selected === n.id}
                  className={cn(
                    'grid cursor-pointer grid-cols-[1fr_140px_70px_80px] items-center border-b border-border/60 text-sm transition',
                    selected === n.id ? 'bg-primary/10 shadow-[inset_3px_0_0] shadow-blue' : n.flagged ? 'bg-gold/5 shadow-[inset_3px_0_0] shadow-gold/60' : 'hover:bg-bg/40',
                  )}
                  onClick={() => setSelected(n.id)}
                >
                  <div className="flex min-w-0 items-center gap-2 px-4 py-2.5" style={{ paddingLeft: 16 + depth * 22 }}>
                    {n.children.length ? (
                      <button
                        type="button"
                        aria-label={open.has(n.id) ? `Collapse ${n.name}’s team` : `Expand ${n.name}’s team`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggle(n.id);
                        }}
                        className="flex size-6 shrink-0 items-center justify-center rounded-md border border-border hover:border-muted"
                      >
                        {open.has(n.id) || visibleIds ? <Minus className="size-3" /> : <Plus className="size-3" />}
                      </button>
                    ) : (
                      <span className="flex size-6 shrink-0 items-center justify-center text-muted" aria-hidden>
                        ·
                      </span>
                    )}
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-border text-[10px] font-bold text-blue">{n.initials}</span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="truncate font-semibold">{n.name}</span>
                        {n.flagged ? <Badge tone="gold">Flagged</Badge> : null}
                        {n.status === 'suspended' ? <Badge tone="danger">Suspended</Badge> : null}
                      </span>
                      <span className="font-mono text-[10px] text-muted">{n.code}</span>
                    </span>
                  </div>
                  <span className="px-4 text-[13px]">
                    <Tier tier={n.topTier} />
                  </span>
                  <span className="px-4 text-[13px] font-bold tabular-nums">{n.paid}</span>
                  <span className="px-4 text-[13px] text-muted">{shortDate(n.joinedAt)}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <div className="flex flex-col gap-4">
          {sel ? (
            <Card className="flex flex-col gap-4 p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-border text-sm font-bold text-blue">{sel.initials}</span>
                <div>
                  <p className="font-bold">{sel.name}</p>
                  <p className="text-xs text-muted">{inviter ? `Invited by ${inviter.name}` : 'Joined without an invite'}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-bg p-3">
                  <p className="text-[11px] text-muted">Friends who bought</p>
                  <p className="text-lg font-extrabold">{sel.paid}</p>
                </div>
                <div className="rounded-xl bg-bg p-3">
                  <p className="text-[11px] text-muted">Team size</p>
                  <p className="text-lg font-extrabold">{teamSize(sel)}</p>
                </div>
              </div>
              {sel.flagged ? (
                <div className="rounded-xl border border-gold/30 bg-gold/10 p-3 text-xs text-ink/90">
                  <p className="mb-1 font-bold text-gold">Why it’s flagged</p>
                  {sel.flagged}
                </div>
              ) : null}
              <div className="grid grid-cols-2 gap-2">
                <Link href={`/users/${sel.id}`} className="flex h-11 items-center justify-center rounded-xl bg-primary text-sm font-bold text-white hover:brightness-110">
                  Open profile
                </Link>
                <Button variant="danger" disabled={sel.status === 'suspended'} onClick={() => setSuspending(true)}>
                  Suspend chain
                </Button>
              </div>
            </Card>
          ) : (
            <Card className="p-5 text-sm text-muted">Pick a member to see their details.</Card>
          )}

          <Card className="p-5">
            <h2 className="mb-3 text-[15px] font-bold">Fraud alerts</h2>
            {alerts.length === 0 ? <p className="text-sm text-muted">No alerts.</p> : null}
            <ul className="flex flex-col gap-3">
              {alerts.map((a) => (
                <li key={a.id} className="flex gap-2.5 text-sm">
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', a.kind === 'self' ? 'bg-muted' : 'bg-gold')} aria-hidden />
                  <span>
                    <b className="font-semibold">{a.title}</b>
                    <span className="block text-xs text-muted">{a.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      {sel ? (
        <PromptDialog
          open={suspending}
          onClose={() => setSuspending(false)}
          title="Suspend the whole chain"
          intro={
            <>
              This suspends <b>{sel.name}</b> and the <b>{teamSize(sel)}</b> account{teamSize(sel) === 1 ? '' : 's'} below them. None of them can log in, buy or withdraw until reactivated.
            </>
          }
          label="Reason (saved to the audit log)"
          placeholder="e.g. Fake accounts from one device"
          confirm="Suspend chain"
          danger
          run={(reason) => api.suspendChain(sel.id, reason)}
        />
      ) : null}
    </>
  );
}
