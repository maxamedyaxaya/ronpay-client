import { z } from 'zod';

import { INVITE_CODE_PATTERN } from '@/lib/invite';

/**
 * Form checks for the account screens (CLAUDE.md §6: validate in the app before sending;
 * the API checks everything again).
 */

export const emailSchema = z.string().trim().min(1, 'Enter your email').email('Enter a valid email address').max(254, 'Enter a valid email address');
export const passwordSchema = z.string().min(8, 'Use at least 8 characters').max(128, 'Use at most 128 characters');
export const codeSchema = z.string().regex(/^\d{6}$/, 'Enter the 6-digit code');

/** Optional; when filled it must look like a real code (letters and numbers, 6 long). */
export const inviteCodeSchema = z.string().regex(INVITE_CODE_PATTERN, 'Invite codes have 6 letters and numbers');

export const signUpSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Enter your full name')
    .max(60, 'Enter your full name'),
  email: emailSchema,
  password: passwordSchema,
});

export const logInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password'),
});

export const resetSchema = z.object({
  code: codeSchema,
  password: passwordSchema,
});

/** First error message per field, for the Input `error` prop. */
export function fieldErrors<T extends string>(error: z.ZodError): Partial<Record<T, string>> {
  const out: Partial<Record<T, string>> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] as T | undefined;
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}
