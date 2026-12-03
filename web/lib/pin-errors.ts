import { isApiError } from '@/lib/api';
import { timeOf } from '@/lib/dates';

/** Turns a PIN error from the API into a message for the PIN field (undefined = not a PIN error). */
export function pinErrorText(e: unknown): string | undefined {
  if (!isApiError(e)) return undefined;
  if (e.code === 'WRONG_PIN') return `Wrong PIN. ${String(e.details.left ?? '')} tries left.`;
  if (e.code === 'PIN_LOCKED') return `Too many wrong PINs. Try again after ${timeOf(String(e.details.until))}, or use Forgot PIN.`;
  if (e.code === 'PIN_NOT_SET') return 'Set your transaction PIN first.';
  return undefined;
}
