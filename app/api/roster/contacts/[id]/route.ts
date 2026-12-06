import { NextResponse } from 'next/server';
import { requireProfileRole } from '../../../../../lib/apiGuards';
import { removeRosterContact } from '../../../../../lib/roster';
import { UUID_PATTERN } from '../../../../utils/validation.utils';
import type { IdRouteContext } from '../../../../types/route.types';

export const runtime = 'nodejs';

/** Takes one email-only invitation off the signed-in editor's roster. */
export async function DELETE(_request: Request, { params }: IdRouteContext) {
  const guard = await requireProfileRole('editor', {
    signedOut: 'You must be signed in to change your roster.',
    forbidden: 'Only editors have a roster.',
    failure: 'Could not check whether this person has a roster.',
    lookupFailure: { error: 'Unable to change your roster right now.', status: 500 },
  });
  if (!guard.allowed) return guard.response;

  const userId = guard.userId;

  const { id } = await params;

  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ error: 'That invitation is not valid.' }, { status: 400 });
  }

  try {
    const removed = await removeRosterContact(userId, id);

    if (removed === null) {
      return NextResponse.json(
        { error: 'Finish onboarding before changing your roster.', code: 'onboarding_required' },
        { status: 400 }
      );
    }

    if (!removed) {
      return NextResponse.json({ error: 'That email invitation is not on your roster.' }, { status: 404 });
    }

    return NextResponse.json({ removed: true });
  } catch (error) {
    console.error('Failed to remove an email invitation.', error);
    return NextResponse.json({ error: 'Unable to change your roster right now.' }, { status: 500 });
  }
}
