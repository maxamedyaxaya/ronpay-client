'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from 'lucide-react';

import { Button, Card, CardHeader, Dialog, Empty, PageHeader, QueryView, TextInput, Toggle, useToast } from '@/components/ui';
import { api } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { useAction, usePosters } from '@/lib/hooks';
import type { Poster } from '@/lib/types';

// Home posters (CLAUDE.md §4.10). Images are 2:1, e.g. 1200×600.
export default function ContentPage() {
  const q = usePosters();
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHeader
        title="Content"
        note="Home posters: the swipeable banner members see on Home"
        right={
          <Button icon={ImagePlus} onClick={() => setAdding(true)}>
            Add poster
          </Button>
        }
      />
      <Card>
        <CardHeader title="Home posters" note="Shown in this order. Images are 2:1, e.g. 1200×600." />
        <QueryView query={q} rows={3}>
          {(list) =>
            list.length === 0 ? (
              <Empty>No posters yet. Members won’t see a banner on Home.</Empty>
            ) : (
              <ul>
                {list.map((p, i) => (
                  <Row key={p.id} p={p} first={i === 0} last={i === list.length - 1} />
                ))}
              </ul>
            )
          }
        </QueryView>
      </Card>
      <AddPoster open={adding} onClose={() => setAdding(false)} />
      <p className="text-xs text-muted">WhatsApp support, the WhatsApp group and the Follow us links are in Settings.</p>
    </>
  );
}

function Row({ p, first, last }: { p: Poster; first: boolean; last: boolean }) {
  const toast = useToast();
  const update = useAction(api.updatePoster);
  const move = useAction(api.movePoster);
  const del = useAction(api.deletePoster);
  const [title, setTitle] = useState(p.title);
  const [link, setLink] = useState(p.link);
  const [confirm, setConfirm] = useState(false);
  const dirty = title !== p.title || link !== p.link;
  const fail = (e: unknown) => toast(errorText(e), 'danger');

  return (
    <li className="flex flex-wrap items-center gap-4 border-t border-border p-4 first:border-t-0">
      {/* eslint-disable-next-line @next/next/no-img-element -- sample images; real ones come from S3 storage */}
      <img src={p.imageUrl} alt="" className={`aspect-[2/1] w-48 rounded-xl object-cover ${p.active ? '' : 'opacity-40 grayscale'}`} />
      <div className="grid min-w-64 flex-1 gap-3 md:grid-cols-2">
        <TextInput label="Description (for screen readers)" value={title} onChange={(e) => setTitle(e.target.value)} />
        <TextInput label="Link (optional)" placeholder="/packages or https://…" value={link} onChange={(e) => setLink(e.target.value)} />
      </div>
      <div className="flex items-center gap-2">
        {dirty ? (
          <Button size="sm" loading={update.isPending} onClick={() => update.mutate([p.id, { title, link }], { onSuccess: () => toast('Poster saved'), onError: fail })}>
            Save
          </Button>
        ) : null}
        <Toggle label={`Show “${p.title}”`} checked={p.active} onChange={(v) => update.mutate([p.id, { active: v }], { onSuccess: () => toast(v ? 'Poster shown' : 'Poster hidden'), onError: fail })} />
        <Button size="sm" variant="ghost" aria-label="Move up" disabled={first} onClick={() => move.mutate([p.id, -1])}>
          <ArrowUp className="size-4" />
        </Button>
        <Button size="sm" variant="ghost" aria-label="Move down" disabled={last} onClick={() => move.mutate([p.id, 1])}>
          <ArrowDown className="size-4" />
        </Button>
        <Button size="sm" variant="ghost" aria-label="Delete poster" onClick={() => setConfirm(true)}>
          <Trash2 className="size-4 text-danger" />
        </Button>
      </div>
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete this poster?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={del.isPending} onClick={() => del.mutate([p.id], { onSuccess: () => toast('Poster deleted'), onError: fail })}>
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-muted">It disappears from Home right away. To keep it for later, switch it off instead.</p>
      </Dialog>
    </li>
  );
}

function AddPoster({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const add = useAction(api.addPoster);
  const [title, setTitle] = useState('');
  const [link, setLink] = useState('');
  const [image, setImage] = useState('');
  const [file, setFile] = useState<File>();
  const [uploading, setUploading] = useState(false);
  const [warn, setWarn] = useState<string>();
  const [error, setError] = useState<string>();

  const pick = (file: File | undefined) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setWarn(Math.abs(img.width / img.height - 2) > 0.05 ? `This image is ${img.width}×${img.height}. Posters look best at 2:1, e.g. 1200×600.` : undefined);
    img.src = url;
    setImage(url);
    setFile(file);
  };

  const close = () => {
    setTitle('');
    setLink('');
    setImage('');
    setFile(undefined);
    setWarn(undefined);
    setError(undefined);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Add a poster"
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button
            loading={uploading || add.isPending}
            onClick={async () => {
              setError(undefined);
              if (!file) return setError('Choose an image.');
              // The image is uploaded first (Cloudflare R2), then the poster is saved with its address.
              let imageUrl: string;
              setUploading(true);
              try {
                imageUrl = await api.uploadPoster(file);
              } catch (e) {
                return setError(errorText(e));
              } finally {
                setUploading(false);
              }
              add.mutate([{ title, imageUrl, link }], {
                onSuccess: () => {
                  toast('Poster added');
                  close();
                },
                onError: (e) => setError(errorText(e)),
              });
            }}
          >
            Add poster
          </Button>
        </>
      }
    >
      <label className="flex aspect-[2/1] cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-border text-sm text-muted hover:border-muted">
        {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
        {image ? <img src={image} alt="" className="size-full object-cover" /> : 'Choose an image (2:1, e.g. 1200×600)'}
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {warn ? <p className="text-xs text-gold">{warn}</p> : null}
      <TextInput label="Description (for screen readers)" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Invite friends and earn" />
      <TextInput label="Link (optional)" value={link} onChange={(e) => setLink(e.target.value)} placeholder="/packages or https://…" hint="An app path like /packages, or a web address" />
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </Dialog>
  );
}
