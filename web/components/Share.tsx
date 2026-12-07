'use client';

import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, Share2 } from 'lucide-react';

import { Button, Dialog, useToast } from '@/components/ui';
import { useConfig } from '@/lib/api/hooks';
import { inviteLink, inviteMessage } from '@/lib/invite';

/** Opens the browser's share sheet when there is one; otherwise copies the text. */
export async function shareText(text: string): Promise<'shared' | 'copied' | 'failed'> {
  try {
    if (navigator.share) {
      await navigator.share({ text });
      return 'shared';
    }
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

/** A Share button: share sheet on phones, "copied" toast on computers. */
export function ShareButton({ text, label = 'Share link', size, variant, full }: { text: string; label?: string; size?: 'sm' | 'md'; variant?: 'primary' | 'secondary'; full?: boolean }) {
  const toast = useToast();
  return (
    <Button
      icon={Share2}
      size={size}
      variant={variant}
      full={full}
      onClick={() => void shareText(text).then((r) => r === 'copied' && toast('Link copied. Paste it in WhatsApp or SMS.'))}
    >
      {label}
    </Button>
  );
}

/** QR code of a link, white box so phones can scan it. */
export function QrBox({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="rounded-2xl bg-white p-3" role="img" aria-label={label}>
        <QRCodeSVG value={value} size={176} marginSize={0} />
      </div>
      <p className="text-xs text-muted">Scan to open</p>
    </div>
  );
}

/** Share and Show QR buttons for the member's personal invite link (CLAUDE.md §4.5.1). */
export function InviteActions({ code }: { code: string }) {
  const [qr, setQr] = useState(false);
  const siteUrl = useConfig().data?.siteUrl;
  return (
    <div className="grid grid-cols-2 gap-3">
      <ShareButton text={inviteMessage(code, siteUrl)} />
      <Button icon={QrCode} variant="outline" onClick={() => setQr(true)}>
        Show QR
      </Button>
      <Dialog open={qr} onClose={() => setQr(false)} title="Your invite QR code">
        <QrBox value={inviteLink(code, siteUrl)} label="QR code for your invite link" />
        <p className="text-center text-sm text-muted">
          Friends who scan it get your code <span className="font-mono font-bold text-ink">{code}</span> filled in on Create account.
        </p>
      </Dialog>
    </div>
  );
}
