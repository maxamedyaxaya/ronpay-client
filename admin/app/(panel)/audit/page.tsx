'use client';

import { useState } from 'react';
import { Search } from 'lucide-react';

import { Card, Empty, PageHeader, QueryView, Table, TextInput, td, th, tr } from '@/components/ui';
import { dateTime } from '@/lib/dates';
import { useAudit } from '@/lib/hooks';

// Every admin action: who, what, when, before/after (CLAUDE.md §4.10). Read-only.
export default function AuditPage() {
  const [q, setQ] = useState('');
  const list = useAudit(q);
  return (
    <>
      <PageHeader
        title="Audit log"
        note="Every admin action, with the value before and after. It can’t be edited or deleted."
        right={
          <div className="relative w-72">
            <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted" aria-hidden />
            <TextInput aria-label="Search the audit log" placeholder="Action, member, admin or reason" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
          </div>
        }
      />
      <Card>
        <QueryView query={list} rows={10}>
          {(rows) =>
            rows.length === 0 ? (
              <Empty>Nothing matches.</Empty>
            ) : (
              <Table label="Audit log">
                <thead>
                  <tr>
                    <th className={th}>When</th>
                    <th className={th}>Admin</th>
                    <th className={th}>Action</th>
                    <th className={th}>On</th>
                    <th className={th}>Before → after</th>
                    <th className={th}>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 200).map((a) => (
                    <tr key={a.id} className={tr}>
                      <td className={`${td} whitespace-nowrap text-muted`}>{dateTime(a.at)}</td>
                      <td className={td}>{a.admin}</td>
                      <td className={`${td} font-semibold`}>{a.action}</td>
                      <td className={td}>{a.target}</td>
                      <td className={`${td} max-w-80 text-xs`}>
                        <span className="text-muted line-through decoration-muted/50">{a.before ?? '—'}</span> <span aria-hidden>→</span>
                        <span className="sr-only">changed to</span> <span>{a.after ?? '—'}</span>
                      </td>
                      <td className={`${td} max-w-64 text-xs text-muted`}>{a.reason ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )
          }
        </QueryView>
      </Card>
    </>
  );
}
