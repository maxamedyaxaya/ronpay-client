'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Send } from 'lucide-react';

import { Badge, Button, Card, CardHeader, Empty, PageHeader, Pills, QueryView, SelectBox, TextArea, TextInput, cn, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { when } from '@/lib/dates';
import { errorText } from '@/lib/errors';
import { useAction, useSent } from '@/lib/hooks';
import { TIER_NAMES } from '@/lib/labels';
import { TIERS, type Audience, type Channel, type TierKey } from '@/lib/types';

const CHANNELS: { key: Channel; label: string }[] = [
  { key: 'push', label: 'Push' },
  { key: 'inApp', label: 'In-app' },
];

// Design reference: docs/RoonPay-UI-Design-v1.1.pdf, page 25. Messages are English only (CLAUDE.md §4.9).
export default function NotificationsPage() {
  const sent = useSent();
  return (
    <>
      <PageHeader title="Notifications" note="Send an announcement to all members, one package group or one member" />
      <div className="grid gap-4 xl:grid-cols-[420px_1fr]">
        <Compose />
        <Card>
          <CardHeader title="Sent" />
          <QueryView query={sent} rows={6}>
            {(list) =>
              list.length === 0 ? (
                <Empty>Nothing sent yet.</Empty>
              ) : (
                <ul>
                  {list.map((n) => (
                    <li key={n.id} className="border-t border-border px-5 py-3.5 first:border-t-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="flex-1 font-semibold">{n.title}</p>
                        {n.channels.map((c) => (
                          <Badge key={c} tone="blue">
                            {CHANNELS.find((x) => x.key === c)?.label}
                          </Badge>
                        ))}
                      </div>
                      <p className="mt-1 text-sm text-ink/80">{n.body}</p>
                      <p className="mt-1 text-xs text-muted">
                        {n.audience} · {n.reach.toLocaleString('en-US')} member{n.reach === 1 ? '' : 's'} · {when(n.at)}
                      </p>
                    </li>
                  ))}
                </ul>
              )
            }
          </QueryView>
        </Card>
      </div>
    </>
  );
}

function Compose() {
  const toast = useToast();
  const send = useAction(api.sendNotification);
  const [kind, setKind] = useState<Audience['kind']>('all');
  const [tier, setTier] = useState<TierKey>('bronze');
  const [who, setWho] = useState<{ id: string; name: string } | null>(null);
  const [search, setSearch] = useState('');
  const [hits, setHits] = useState<{ id: string; name: string; email: string }[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [channels, setChannels] = useState<Channel[]>(['push', 'inApp']);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let live = true;
    if (kind === 'member' && !who) api.searchMembers(search).then((r) => live && setHits(r));
    return () => {
      live = false;
    };
  }, [search, kind, who]);

  const audience: Audience | null = kind === 'all' ? { kind } : kind === 'tier' ? { kind, tier } : who ? { kind, ...who } : null;
  const reachQuery = useQuery({ queryKey: ['audienceSize', audience], queryFn: () => (audience ? api.audienceSize(audience) : 0) });
  const reach = reachQuery.data ?? 0;

  return (
    <Card className="flex h-fit flex-col gap-4 p-5">
      <h2 className="text-[15px] font-bold">New announcement</h2>
      <Pills
        label="Send to"
        value={kind}
        onChange={(k) => {
          setKind(k);
          setWho(null);
        }}
        options={[
          { key: 'all', label: 'All members' },
          { key: 'tier', label: 'Package group' },
          { key: 'member', label: 'One member' },
        ]}
      />
      {kind === 'tier' ? (
        <SelectBox label="Members who own" value={tier} onChange={(e) => setTier(e.target.value as TierKey)}>
          {TIERS.map((t) => (
            <option key={t} value={t}>
              {TIER_NAMES[t]}
            </option>
          ))}
        </SelectBox>
      ) : null}
      {kind === 'member' ? (
        who ? (
          <div className="flex items-center justify-between rounded-xl bg-bg px-3 py-2 text-sm">
            <b>{who.name}</b>
            <Button size="sm" variant="ghost" onClick={() => setWho(null)}>
              Change
            </Button>
          </div>
        ) : (
          <div>
            <TextInput label="Find member" placeholder="Name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
            {hits.length ? (
              <ul className="mt-1 overflow-hidden rounded-xl border border-border">
                {hits.map((h) => (
                  <li key={h.id}>
                    <button type="button" className="flex min-h-11 w-full flex-col px-3 py-2 text-left text-sm hover:bg-bg" onClick={() => setWho({ id: h.id, name: h.name })}>
                      <b>{h.name}</b>
                      <span className="text-xs text-muted">{h.email}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )
      ) : null}
      <TextInput label="Title" maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. New Royal Diamond poster" />
      <TextArea label="Message" maxLength={240} value={body} onChange={(e) => setBody(e.target.value)} hint={`${body.length}/240`} />
      <fieldset>
        <legend className="mb-2 text-xs font-semibold text-muted">Channels</legend>
        <div className="flex gap-2">
          {CHANNELS.map((c) => (
            <label key={c.key} className={cn('flex h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm', channels.includes(c.key) ? 'border-blue bg-primary/15' : 'border-border')}>
              <input type="checkbox" className="accent-blue" checked={channels.includes(c.key)} onChange={() => setChannels((x) => (x.includes(c.key) ? x.filter((y) => y !== c.key) : [...x, c.key]))} />
              {c.label}
            </label>
          ))}
        </div>
      </fieldset>
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <Button
        icon={Send}
        disabled={!audience}
        loading={send.isPending}
        onClick={() =>
          audience &&
          send.mutate([{ audience, title, body, channels }], {
            onSuccess: (n) => {
              toast(`Sent to ${n.reach.toLocaleString('en-US')} member${n.reach === 1 ? '' : 's'}`);
              setTitle('');
              setBody('');
              setError(undefined);
            },
            onError: (e) => setError(errorText(e)),
          })
        }
      >
        Send to {reach.toLocaleString('en-US')} member{reach === 1 ? '' : 's'}
      </Button>
    </Card>
  );
}
