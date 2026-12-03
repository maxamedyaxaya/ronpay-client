import { isApiError } from '@/lib/api/errors';

/** A plain-English message for any error, for places without a more specific text. */
export function errorText(e: unknown): string {
  if (isApiError(e)) {
    if (e.code === 'UNAUTHENTICATED') return 'Please log in again.';
    if (e.code === 'NOT_FOUND') return 'We couldn’t find this.';
  }
  return 'Something went wrong. Please try again.';
}
