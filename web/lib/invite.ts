/**
 * Personal invite codes (CLAUDE.md §4.5.1): 6 characters, letters and numbers, without the
 * look-alikes 0/O, 1/I/L, so people don't mistype them. Upper or lower case both work.
 * Same rules as mobile/lib/invite.ts.
 */
export const INVITE_CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const INVITE_CODE_LENGTH = 6;
export const INVITE_CODE_PATTERN = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;

/** What the member typed → upper case, only allowed characters, at most 6. */
export function cleanInviteCode(typed: string): string {
  return typed
    .toUpperCase()
    .split('')
    .filter((c) => INVITE_CODE_CHARS.includes(c))
    .join('')
    .slice(0, INVITE_CODE_LENGTH);
}

/** Where the website runs. Placeholder domain until the real one is chosen. */
export const SITE_URL = 'https://roonpay.example';

/** The invite link that carries the code. */
export const inviteLink = (code: string) => `${SITE_URL}/invite/${code}`;

export const inviteMessage = (code: string) =>
  `Join me on RoomPay! Sign up with my invite code ${code} or open this link: ${inviteLink(code)}`;

