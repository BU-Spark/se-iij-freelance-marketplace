/**
 * clerk.utils.ts
 *
 * Clerk rejects with `{ errors: [{ code, longMessage, message }] }`. Every form needs the same
 * "show the sentence meant for the person" logic, so it lives here instead of in each form.
 */

export type ClerkApiError = {
  code?: string;
  longMessage?: string;
  message?: string;
};

/** The first error Clerk attached to a rejection, if the value looks like one. */
export function firstClerkError(error: unknown): ClerkApiError | undefined {
  if (!error || typeof error !== 'object') return undefined;
  return (error as { errors?: ClerkApiError[] }).errors?.[0];
}

/** Clerk's long message, then its short message, then a plain Error, then the caller's fallback. */
export function clerkMessage(error: unknown, fallback: string): string {
  const first = firstClerkError(error);
  if (first?.longMessage) return first.longMessage;
  if (first?.message) return first.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
