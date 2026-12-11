import { NextResponse } from 'next/server';
import { isMoveDirection, moveBeat, removeBeat } from '../../../../../lib/beats';
import { readJsonBody, refuse, requireTeam } from '../../../../../lib/apiGuards';
import { isRecord } from '../../../../utils/validation.utils';
import type { IdRouteContext } from '../../../../types/route.types';

export const runtime = 'nodejs';

/**
 * Middleware guards the /admin pages, not /api, so every handler checks the team here and fails
 * closed. Returns the response to send when the caller may not change the beats.
 */
const beatGuard = {
  signedOut: 'You must be signed in to change the beats.',
  forbidden: 'Only the Story Match team can change the beats.',
  failure: 'Could not check whether this person may change the beats.',
};

/** Moves a beat one place earlier or later in the onboarding picker and returns the new order */
export async function PATCH(request: Request, { params }: IdRouteContext) {
  const guard = await requireTeam(beatGuard);
  if (!guard.allowed) return guard.response;

  const parsed = await readJsonBody(request, 'The beat update is not valid JSON.');
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  if (!isRecord(body) || !isMoveDirection(body.direction)) {
    return refuse('Choose whether to move the beat up or down.', 400);
  }

  const { id } = await params;

  try {
    const result = await moveBeat(id, body.direction);

    if (result.status === 'not-found') {
      return refuse('Beat not found.', 404);
    }

    return NextResponse.json({ beats: result.beats });
  } catch (error) {
    console.error('Failed to move a beat.', error);
    return refuse('Unable to move this beat right now.', 500);
  }
}

/**
 * Takes a beat out of the onboarding picker. Profile rows keep the names they already stored, so
 * this only changes what new freelancers are offered.
 */
export async function DELETE(_request: Request, { params }: IdRouteContext) {
  const guard = await requireTeam(beatGuard);
  if (!guard.allowed) return guard.response;

  const { id } = await params;

  try {
    const removed = await removeBeat(id);

    if (!removed) {
      return refuse('Beat not found.', 404);
    }

    return NextResponse.json({ removed: true });
  } catch (error) {
    console.error('Failed to remove a beat.', error);
    return refuse('Unable to remove this beat right now.', 500);
  }
}
