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

export type JsonRequestInit = Omit<RequestInit, 'body' | 'method'> & { method?: string; body?: unknown };

/**
 * Sends a request whose response is JSON, and reads it. A JSON `body` is stringified and the
 * content type set here, so callers never repeat that. Throws only when the network call fails.
 */
export async function requestJson<T = unknown>(
  url: string,
  { method = 'GET', body, headers, ...init }: JsonRequestInit = {}
): Promise<{ ok: boolean; status: number; body: T | null }> {
  const hasBody = body !== undefined;
  const response = await fetch(url, {
    ...init,
    method,
    headers: hasBody ? { 'Content-Type': 'application/json', ...headers } : headers,
    body: hasBody ? JSON.stringify(body) : undefined,
  });

  return { ok: response.ok, status: response.status, body: await readJson<T>(response) };
}

/**
 * The parsed body of a request that must succeed; throws the server's message (or `fallback`)
 * when it did not, which is what the callers' existing `catch` blocks already handle.
 */
export async function sendJson<T = unknown>(url: string, init: JsonRequestInit, fallback: string): Promise<T | null> {
  const { ok, body } = await requestJson<T>(url, init);
  if (!ok) throw new Error(errorMessage(body as { error?: unknown } | null, fallback));
  return body;
}
