import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { requireTeam } from '../../../../lib/apiGuards';
import { VIEW_AS_COOKIE, verifyViewAsCookieValue } from '../../../../lib/viewAs';
import { recordViewAsEnd } from '../../../../lib/viewAsAudit';

export const runtime = 'nodejs';

/**
 * Leaves the account being viewed and returns the admin to the Accounts tab. Safe to call twice:
 * the cookie is cleared either way, and the audit row only closes once.
 */
export async function DELETE() {
  const guard = await requireTeam({
    signedOut: 'You must be signed in to stop viewing an account.',
    forbidden: 'Only the Story Match team can stop viewing an account.',
    failure: 'Could not check whether this person may stop viewing an account.',
  });
  if (!guard.allowed) return guard.response;

  const raw = (await cookies()).get(VIEW_AS_COOKIE)?.value;
  const payload = raw ? await verifyViewAsCookieValue(raw) : null;

  // A cookie that belongs to someone else is ignored rather than closed on their behalf
  if (payload && payload.a === guard.userId) {
    try {
      await recordViewAsEnd(payload.id);
    } catch (error) {
      console.error('Could not close the view-as audit row.', error);
    }
  }

  const response = NextResponse.json({ redirectTo: '/admin/accounts' });
  response.cookies.set(VIEW_AS_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });

  return response;
}
