import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { loadProfileRoles } from '../../../../lib/profile';
import { addRosterContact } from '../../../../lib/roster';
import { isValidEmail } from '../../../../app/utils/validation.utils';
import type { ProfileRole } from '../../../../app/types/profile.types';

export const runtime = 'nodejs';

/**
 * Saves an email address to the signed-in editor's roster, even before that person has an
 * account. `notify` sends a Clerk invitation email; a failed send still leaves the address saved.
 */
export async function POST(request: Request) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: 'You must be signed in to invite freelancers.' }, { status: 401 });
  }

  let roles: ProfileRole[];
  try {
    roles = await loadProfileRoles(userId);
  } catch (error) {
    console.error('Could not check whether this person has a roster.', error);
    return NextResponse.json({ error: 'Unable to add to your roster right now.' }, { status: 500 });
  }

  if (!roles.includes('editor')) {
    return NextResponse.json({ error: 'Only editors have a roster.' }, { status: 403 });
  }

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
