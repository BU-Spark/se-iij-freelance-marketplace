import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { isSignedInUserAdmin } from './auth';
import { loadProfileRoles } from './profile';
import type { ProfileRole } from '../app/types/profile.types';

/**
 * Route-level permission helpers.
 *
 * Middleware guards pages, not `/api`, so every protected route re-checks here. A guard answers
 * either "allowed, as this person" or "not allowed, send this response". Each route passes its own
 * wording, so the messages a person sees stay with the feature they were written for.
 */

/** A JSON error body, the shape every route answers with */
export const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

export type BodyResult = { ok: true; body: unknown } | { ok: false; response: NextResponse };

/** Parses a request body, or answers 400 with the caller's wording. */
export async function readJsonBody(request: Request, message: string): Promise<BodyResult> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return { ok: false, response: refuse(message, 400) };
  }
}

export type GuardMessages = {
  /** nobody is signed in */
  signedOut: string;
  /** signed in, but not allowed */
  forbidden: string;
  /** console message when the permission lookup itself fails */
  failure: string;
};

export type RoleGuardMessages = GuardMessages & {
  /** the profile lookup failed; roster routes answer 500 rather than treating it as "not allowed" */
  lookupFailure: { error: string; status: number };
};

export type GuardResult = { allowed: true; userId: string } | { allowed: false; response: NextResponse };

const refused = (response: NextResponse): GuardResult => ({ allowed: false, response });

/** Signed in and on the Story Match team. Fails closed when Clerk cannot answer. */
export async function requireTeam({ signedOut, forbidden, failure }: GuardMessages): Promise<GuardResult> {
  const { userId } = await auth();

  if (!userId) {
    return refused(refuse(signedOut, 401));
  }

  try {
    if (!(await isSignedInUserAdmin())) {
      return refused(refuse(forbidden, 403));
    }
  } catch (error) {
    console.error(failure, error);
    return refused(refuse(forbidden, 403));
  }

  return { allowed: true, userId };
}

/** Signed in and holding `role` in their profile rows. */
export async function requireProfileRole(
  role: ProfileRole,
  { signedOut, forbidden, failure, lookupFailure }: RoleGuardMessages
): Promise<GuardResult> {
  const { userId } = await auth();

  if (!userId) {
    return refused(refuse(signedOut, 401));
  }

  try {
    if (!(await loadProfileRoles(userId)).includes(role)) {
      return refused(refuse(forbidden, 403));
    }
  } catch (error) {
    console.error(failure, error);
    return refused(refuse(lookupFailure.error, lookupFailure.status));
  }

  return { allowed: true, userId };
}
