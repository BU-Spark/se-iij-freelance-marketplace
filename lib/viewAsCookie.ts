/**
 * The signed cookie that lets an admin look at the app as someone else.
 *
 * This module is deliberately free of `next/headers` and the database: middleware runs on the edge
 * and only needs to verify the cookie, while server code reads it and writes the audit trail.
 */

export const VIEW_AS_COOKIE = 'sm_view_as';

/** How long one viewing lasts before the admin has to start it again */
export const VIEW_AS_TTL_SECONDS = 30 * 60;

export type ViewAsRole = 'editor' | 'freelancer';

/** The cookie payload. Short keys keep the cookie well under the 4 KB browser limit. */
export type ViewAsPayload = {
  /** the admin whose session owns this cookie */
  a: string;
  /** the viewed person's Clerk id, which is what every loader keys on */
  t: string;
  /** the viewed person's `users.id` */
  u: string;
  /** display name for the banner */
  n: string;
  /** the workspace the admin started on */
  r: ViewAsRole;
  /** the audit row to close when viewing ends */
  id: string;
  /** expiry, in milliseconds since the epoch */
  e: number;
};

export type ViewAsSession = {
  actorClerkId: string;
  targetClerkId: string;
  targetUserId: string;
  targetName: string;
  role: ViewAsRole;
  auditId: string;
  expiresAt: number;
};

const VERSION = 'v1';
// Created per call: test environments such as jsdom do not expose TextEncoder at module load
const encode = (text: string) => new TextEncoder().encode(text);

/** VIEW_AS_SECRET is preferred so the cookie can be rotated without touching the Clerk keys */
export const viewAsSecret = (): string => process.env.VIEW_AS_SECRET || process.env.CLERK_SECRET_KEY || '';

const toBase64Url = (bytes: Uint8Array): string => {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (value: string): Uint8Array<ArrayBuffer> | null => {
  try {
    const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = new Uint8Array(new ArrayBuffer(binary.length));
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes;
  } catch {
    return null;
  }
};

const keyFor = (secret: string) =>
  crypto.subtle.importKey('raw', encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

export const toPayload = (session: ViewAsSession): ViewAsPayload => ({
  a: session.actorClerkId,
  t: session.targetClerkId,
  u: session.targetUserId,
  n: session.targetName,
  r: session.role,
  id: session.auditId,
  e: session.expiresAt,
});

export const toSession = (payload: ViewAsPayload): ViewAsSession => ({
  actorClerkId: payload.a,
  targetClerkId: payload.t,
  targetUserId: payload.u,
  targetName: payload.n,
  role: payload.r,
  auditId: payload.id,
  expiresAt: payload.e,
});

const isRole = (value: unknown): value is ViewAsRole => value === 'editor' || value === 'freelancer';

/** A payload is only usable when every field is present, the role is real, and it has not expired */
const isPayload = (value: unknown): value is ViewAsPayload => {
  if (typeof value !== 'object' || value === null) return false;
  const payload = value as Partial<ViewAsPayload>;

  return (
    typeof payload.a === 'string' &&
    Boolean(payload.a) &&
    typeof payload.t === 'string' &&
    Boolean(payload.t) &&
    typeof payload.u === 'string' &&
    Boolean(payload.u) &&
    typeof payload.n === 'string' &&
    typeof payload.id === 'string' &&
    Boolean(payload.id) &&
    isRole(payload.r) &&
    typeof payload.e === 'number' &&
    Number.isFinite(payload.e) &&
    payload.e > Date.now()
  );
};

/** Signs a session for the Set-Cookie header; null when no secret is configured, which fails closed */
export async function signViewAsCookie(session: ViewAsSession): Promise<string | null> {
  const secret = viewAsSecret();
  if (!secret) return null;

  const body = toBase64Url(encode(JSON.stringify(toPayload(session))));
  const signed = `${VERSION}.${body}`;
  const signature = await crypto.subtle.sign('HMAC', await keyFor(secret), encode(signed));

  return `${signed}.${toBase64Url(new Uint8Array(signature))}`;
}

/**
 * Verifies the signature and expiry. Returns null for anything tampered with, malformed, or expired,
 * so a forged cookie can never turn into an identity.
 */
export async function verifyViewAsCookieValue(value: string): Promise<ViewAsPayload | null> {
  const secret = viewAsSecret();
  if (!secret) return null;

  const parts = value.split('.');
  if (parts.length !== 3) return null;

  const [version, body, signature] = parts;
  if (version !== VERSION || !body || !signature) return null;

  const signatureBytes = fromBase64Url(signature);
  if (!signatureBytes) return null;

  const valid = await crypto.subtle.verify('HMAC', await keyFor(secret), signatureBytes, encode(`${version}.${body}`));
  if (!valid) return null;

  const payloadBytes = fromBase64Url(body);
  if (!payloadBytes) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(payloadBytes));
  } catch {
    return null;
  }

  return isPayload(parsed) ? parsed : null;
}
