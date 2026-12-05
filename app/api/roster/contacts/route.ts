import { NextResponse } from 'next/server';
import { requireProfileRole } from '../../../../lib/apiGuards';
import { addRosterContact } from '../../../../lib/roster';
import { isValidEmail } from '../../../../app/utils/validation.utils';

export const runtime = 'nodejs';

/**
 * Saves an email address to the signed-in editor's roster, even before that person has an
 * account. `notify` sends a Clerk invitation email; a failed send still leaves the address saved.
 */
export async function POST(request: Request) {
  const guard = await requireProfileRole('editor', {
    signedOut: 'You must be signed in to invite freelancers.',
    forbidden: 'Only editors have a roster.',
    failure: 'Could not check whether this person has a roster.',
    lookupFailure: { error: 'Unable to add to your roster right now.', status: 500 },
  });
  if (!guard.allowed) return guard.response;

  const userId = guard.userId;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'The invite is not valid JSON.' }, { status: 400 });
  }

  const email = (body as { email?: unknown } | null)?.email;
  const notify = (body as { notify?: unknown } | null)?.notify === true;

  if (typeof email !== 'string' || !isValidEmail(email.trim())) {
    return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  }

  try {
    const result = await addRosterContact(userId, email, notify);

    // No `users` row yet: the page would not have offered a roster either
    if (!result) {
      return NextResponse.json(
        { error: 'Finish onboarding before saving freelancers.', code: 'onboarding_required' },
        { status: 400 }
      );
    }

    if (result.kind === 'self') {
      return NextResponse.json({ error: 'You can’t add your own email address.' }, { status: 400 });
    }

    if (result.kind === 'member') {
      return NextResponse.json({ member: result.saved ?? null });
    }

    return NextResponse.json({ contact: result.contact });
  } catch (error) {
    console.error('Failed to add an email to a roster.', error);
    return NextResponse.json({ error: 'Unable to add to your roster right now.' }, { status: 500 });
  }
}
