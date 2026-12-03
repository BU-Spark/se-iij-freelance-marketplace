import { auth } from '@clerk/nextjs/server';
import { cookies } from 'next/headers';
import { VIEW_AS_COOKIE, toSession, verifyViewAsCookieValue, type ViewAsSession } from './viewAsCookie';

export { VIEW_AS_COOKIE, VIEW_AS_TTL_SECONDS, signViewAsCookie, verifyViewAsCookieValue } from './viewAsCookie';
export type { ViewAsRole, ViewAsSession } from './viewAsCookie';

/** Who is asking, and who their requests are being answered as */
export type ActingSession = {
  /** the signed-in person; the admin while viewing as someone else */
  actorClerkId: string | null;
  /** the identity every loader should use */
  actingClerkId: string | null;
  /** set only while an admin is viewing as another person */
  viewAs: ViewAsSession | null;
};

/** A missing cookie jar (unit tests, static rendering) simply means nobody is impersonating */
const readCookie = async (): Promise<string | undefined> => {
  try {
    return (await cookies()).get(VIEW_AS_COOKIE)?.value;
  } catch {
    return undefined;
  }
};

/**
 * The one place that decides whose data a request sees.
 *
 * The cookie is honoured only when it is valid *and* it belongs to the person who is signed in, so a
 * copied cookie is useless in another browser. Anything unexpected falls back to the real account.
 */
export async function getActingSession(): Promise<ActingSession> {
  const { userId } = await auth();
  if (!userId) return { actorClerkId: null, actingClerkId: null, viewAs: null };

  const raw = await readCookie();
  if (!raw) return { actorClerkId: userId, actingClerkId: userId, viewAs: null };

  const payload = await verifyViewAsCookieValue(raw);
  if (!payload || payload.a !== userId) return { actorClerkId: userId, actingClerkId: userId, viewAs: null };

  const viewAs = toSession(payload);
  return { actorClerkId: userId, actingClerkId: viewAs.targetClerkId, viewAs };
}

/** The Clerk id to load data for: the viewed person while viewing as, the signed-in person otherwise */
export async function getActingUserId(): Promise<string | null> {
  return (await getActingSession()).actingClerkId;
}
