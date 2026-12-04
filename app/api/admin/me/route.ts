import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { isSignedInUserAdmin } from '../../../../lib/auth';
import { db } from '../../../../lib/db';

export const runtime = 'nodejs';

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Middleware guards the /admin pages, not /api, so the team check lives here and fails closed.
 * Returns the response to send when the caller may not change their own account.
 */
async function teamOnly(): Promise<NextResponse | null> {
  const { userId } = await auth();

  if (!userId) {
    return refuse('You must be signed in to change your account.', 401);
  }

  try {
    if (!(await isSignedInUserAdmin())) {
      return refuse('Only the Story Match team can change this account.', 403);
    }
  } catch (error) {
    console.error('Could not check whether this person may change their account.', error);
    return refuse('Only the Story Match team can change this account.', 403);
  }

  return null;
}

/**
 * Keeps the admin's users row in step with the Clerk name the Account page saves. Only the name
 * is touched: email, bios and roles belong to the profile and suspension flows.
 */
export async function PATCH(request: Request) {
  const denied = await teamOnly();
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return refuse('The account details are not valid JSON.', 400);
  }

  if (!isRecord(body)) {
    return refuse('The account details are invalid.', 400);
  }

  const firstName = typeof body.firstName === 'string' ? body.firstName.trim() : '';
  const lastName = typeof body.lastName === 'string' ? body.lastName.trim() : '';

  if (!firstName) {
    return refuse('Add your first name.', 400);
  }

  const { userId } = await auth();

  try {
    const updated = await db.query(
      `UPDATE users
          SET first_name = $2,
              last_name = $3,
              updated_at = NOW()
        WHERE clerk_id = $1
        RETURNING id`,
      [userId, firstName, lastName]
    );

    if (updated.rowCount === 0) {
      return refuse('There is no profile row for this account yet.', 404);
    }

    return NextResponse.json({ name: `${firstName} ${lastName}`.trim() });
  } catch (error) {
    console.error('Could not save the admin name.', error);
    return refuse('Unable to save your account right now.', 500);
  }
}
