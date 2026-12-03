import { Badge } from '@/components/ui';
import type { MemberRow } from '@/lib/types';

export function MemberBadge({ m }: { m: Pick<MemberRow, 'status' | 'flagged' | 'topTier'> }) {
  if (m.status === 'suspended') return <Badge tone="danger">Suspended</Badge>;
  if (m.flagged) return <Badge tone="gold">Flagged</Badge>;
  if (!m.topTier) return <Badge>No package</Badge>;
  return <Badge tone="success">Active</Badge>;
}
