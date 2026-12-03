import { auth } from '@clerk/nextjs/server';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { isSignedInUserAdmin } from '../../../../lib/auth';
import { VIEW_AS_COOKIE, verifyViewAsCookieValue } from '../../../../lib/viewAs';
import { recordViewAsEnd } from '../../../../lib/viewAsAudit';

export const runtime = 'nodejs';

/**
 * Leaves the account being viewed and returns the admin to the Accounts tab. Safe to call twice:
 * the cookie is cleared either way, and the audit row only closes once.
 */
export async function DELETE() {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: 'You must be signed in to stop viewing an account.' }, { status: 401 });
  }

  try {
    if (!(await isSignedInUserAdmin())) {
      return NextResponse.json({ error: 'Only the Story Match team can stop viewing an account.' }, { status: 403 });
    }
  } catch (error) {
    console.error('Could not check whether this person may stop viewing an account.', error);
    return NextResponse.json({ error: 'Only the Story Match team can stop viewing an account.' }, { status: 403 });
  }

  const raw = (await cookies()).get(VIEW_AS_COOKIE)?.value;
  const payload = raw ? await verifyViewAsCookieValue(raw) : null;

  // A cookie that belongs to someone else is ignored rather than closed on their behalf
  if (payload && payload.a === userId) {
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
