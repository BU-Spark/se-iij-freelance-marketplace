import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { getAccount } from '../../../../../../lib/accounts';
import { isSignedInUserAdmin } from '../../../../../../lib/auth';
import { VIEW_AS_COOKIE, VIEW_AS_TTL_SECONDS, signViewAsCookie } from '../../../../../../lib/viewAs';
import { recordViewAsStart } from '../../../../../../lib/viewAsAudit';
import type { ProfileRole } from '../../../../../types/profile.types';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ id: string }> };

const displayName = (account: { first_name: string; last_name: string; email: string }) =>
  `${account.first_name} ${account.last_name}`.trim() || account.email;

/** The workspace a person belongs in */
const workspaceFor = (role: ProfileRole) => (role === 'editor' ? '/dashboard' : '/dashboard/freelancer');

const isProfileRole = (value: unknown): value is ProfileRole => value === 'editor' || value === 'freelancer';

/** The role to open when the admin did not pick one: someone with both starts on the editor desk */
const defaultRoleFor = (roles: string[]): ProfileRole | null =>
  roles.includes('editor') ? 'editor' : roles.includes('freelancer') ? 'freelancer' : null;

/** The role the admin asked for; undefined when the request has no body, which means "pick one" */
const requestedRole = async (request: Request): Promise<unknown> => {
  try {
    const body = (await request.json()) as { role?: unknown } | null;
    return body?.role;
  } catch {
    return undefined;
  }
};

/**
 * Starts a read-only "view as" session for one account. Middleware guards the /admin pages, not
 * /api, so the team check lives here and fails closed: if Clerk cannot say who is calling, nobody
 * gets a cookie.
 */
export async function POST(request: Request, { params }: RouteContext) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: 'You must be signed in to view an account.' }, { status: 401 });
  }

  try {
    if (!(await isSignedInUserAdmin())) {
      return NextResponse.json({ error: 'Only the Story Match team can view an account.' }, { status: 403 });
    }
  } catch (error) {
    console.error('Could not check whether this person may view an account.', error);
    return NextResponse.json({ error: 'Only the Story Match team can view an account.' }, { status: 403 });
  }

  const { id } = await params;
  const requested = await requestedRole(request);

  if (requested !== undefined && !isProfileRole(requested)) {
    return NextResponse.json({ error: 'Choose whether to view as an editor or a freelancer.' }, { status: 400 });
  }

  try {
    const account = await getAccount(id);

    if (!account) {
      return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    }

    // No role asked for means "the one they have"
    const role = requested ?? defaultRoleFor(account.roles);

    if (!role || !account.roles.includes(role)) {
      return NextResponse.json(
        { error: requested ? 'This account does not have that workspace.' : 'This account has no workspace to view.' },
        { status: 400 }
      );
    }

    const name = displayName(account);

    // Sign the cookie only after the audit row exists, so nothing is viewable without a trace
    const auditId = await recordViewAsStart({
      actorClerkId: userId,
      targetUserId: account.id,
      targetClerkId: account.clerk_id,
      targetName: name,
      role,
    });

    const cookie = await signViewAsCookie({
      actorClerkId: userId,
      targetClerkId: account.clerk_id,
      targetUserId: account.id,
      targetName: name,
      role,
      auditId,
      expiresAt: Date.now() + VIEW_AS_TTL_SECONDS * 1000,
    });

    if (!cookie) {
      return NextResponse.json({ error: 'Viewing as another person is not configured.' }, { status: 500 });
    }

    const response = NextResponse.json({ redirectTo: workspaceFor(role), viewingAs: { name, role } });
    response.cookies.set(VIEW_AS_COOKIE, cookie, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: VIEW_AS_TTL_SECONDS,
    });

    return response;
  } catch (error) {
    console.error('Failed to start viewing this account.', error);
    return NextResponse.json({ error: 'Unable to view this account right now.' }, { status: 500 });
  }
}
