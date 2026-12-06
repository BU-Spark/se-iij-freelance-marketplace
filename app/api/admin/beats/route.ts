import { NextResponse } from 'next/server';
import { addBeat, MAX_BEAT_NAME_LENGTH } from '../../../../lib/beats';
import { requireTeam } from '../../../../lib/apiGuards';
import { BEAT_OTHER } from '../../../onboarding/constants';
import { isRecord } from '../../../utils/validation.utils';

export const runtime = 'nodejs';

/**
 * Adds a beat to the onboarding picker. Middleware guards the /admin pages, not /api, so the team
 * check lives here and fails closed.
 */
export async function POST(request: Request) {
  const guard = await requireTeam({
    signedOut: 'You must be signed in to add a beat.',
    forbidden: 'Only the Story Match team can add beats.',
    failure: 'Could not check whether this person may add beats.',
  });
  if (!guard.allowed) return guard.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'The beat is not valid JSON.' }, { status: 400 });
  }

  if (!isRecord(body) || typeof body.name !== 'string') {
    return NextResponse.json({ error: 'Add a beat name.' }, { status: 400 });
  }

  const name = body.name.trim();

  if (!name) {
    return NextResponse.json({ error: 'Add a beat name.' }, { status: 400 });
  }

  if (name.length > MAX_BEAT_NAME_LENGTH) {
    return NextResponse.json(
      { error: `Keep the beat name under ${MAX_BEAT_NAME_LENGTH} characters.` },
      { status: 400 }
    );
  }

  // "Other" is the chip that reveals the free-text field, so it is not an ordinary beat
  if (name.toLowerCase() === BEAT_OTHER.toLowerCase()) {
    return NextResponse.json({ error: 'That name is reserved for the "Other" option.' }, { status: 400 });
  }

  try {
    const result = await addBeat(name);

    if (result.status === 'exists') {
      return NextResponse.json({ error: 'That beat is already on the list.' }, { status: 409 });
    }

    return NextResponse.json({ beat: result.beat }, { status: 201 });
  } catch (error) {
    console.error('Failed to add a beat.', error);
    return NextResponse.json({ error: 'Unable to add this beat right now.' }, { status: 500 });
  }
}
