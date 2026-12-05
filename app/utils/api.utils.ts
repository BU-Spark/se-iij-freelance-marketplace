/**
 * Client-side helpers for the JSON API routes.
 *
 * A route can answer with an error body, an empty body, or plain text (a proxy or dev server), so
 * reading a response should never throw just because the body is not JSON.
 */

/** The response body, or null when it is empty or not JSON. */
export async function readJson<T = unknown>(response: Response): Promise<T | null> {
  return (await response.json().catch(() => null)) as T | null;
}

/** The server's message from an error body, or `fallback` when it has none. */
export function errorMessage(body: { error?: unknown } | null | undefined, fallback: string): string {
  const message = body?.error;
  return typeof message === 'string' && message.trim() ? message : fallback;
}
