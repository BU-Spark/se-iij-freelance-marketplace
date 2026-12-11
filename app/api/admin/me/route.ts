import { NextResponse } from 'next/server';
import { readJsonBody, refuse, requireTeam } from '../../../../lib/apiGuards';
import { db } from '../../../../lib/db';
import { isRecord } from '../../../utils/validation.utils';

export const runtime = 'nodejs';

/**
 * Keeps the admin's users row in step with the Clerk name the Account page saves. Only the name
 * is touched: email, bios and roles belong to the profile and suspension flows.
 */
export async function PATCH(request: Request) {
  const guard = await requireTeam({
    signedOut: 'You must be signed in to change your account.',
    forbidden: 'Only the Story Match team can change this account.',
    failure: 'Could not check whether this person may change their account.',
  });
  if (!guard.allowed) return guard.response;

  const parsed = await readJsonBody(request, 'The account details are not valid JSON.');
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  if (!isRecord(body)) {
    return refuse('The account details are invalid.', 400);
  }

  const firstName = typeof body.firstName === 'string' ? body.firstName.trim() : '';
  const lastName = typeof body.lastName === 'string' ? body.lastName.trim() : '';

  if (!firstName) {
    return refuse('Add your first name.', 400);
  }

  const { userId } = guard;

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
