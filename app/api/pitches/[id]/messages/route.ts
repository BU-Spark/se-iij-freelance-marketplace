import { NextResponse } from 'next/server';
import { getActingSession, getActingUserId } from '../../../../../lib/viewAs';
import { readJsonBody } from '../../../../../lib/apiGuards';
import {
  canViewPitch,
  createPitchMessage,
  getPitch,
  listPitchMessages,
  loadPitchViewer,
  type PitchViewer,
} from '../../../../../lib/pitches';
import { isRecord } from '../../../../utils/validation.utils';
import type { IdRouteContext } from '../../../../types/route.types';

export const runtime = 'nodejs';

type PitchThread = { error: NextResponse } | { pitchId: string; viewer: PitchViewer };

/**
 * The thread belongs to the pitch's freelancer and target editor, and opens once the editor
 * accepts. Missing and someone else's pitch answer the same way, so ids do not leak.
 */
async function threadFor(id: string, clerkId: string): Promise<PitchThread> {
  const [viewer, pitch] = await Promise.all([loadPitchViewer(clerkId), getPitch(id)]);

  if (!pitch || !viewer || !canViewPitch(viewer, pitch)) {
    return { error: NextResponse.json({ error: 'Pitch not found.' }, { status: 404 }) };
  }

  if (pitch.status !== 'accepted') {
    return { error: NextResponse.json({ error: 'Chat opens once the pitch is accepted.' }, { status: 403 }) };
  }

  return { pitchId: pitch.id, viewer };
}

/** The thread so far, oldest first; both sides poll this every few seconds. */
export async function GET(_request: Request, { params }: IdRouteContext) {
  const userId = await getActingUserId();

  if (!userId) {
    return NextResponse.json({ error: 'You must be signed in to read messages.' }, { status: 401 });
  }

  try {
    const { id } = await params;
    const thread = await threadFor(id, userId);
    if ('error' in thread) return thread.error;

    return NextResponse.json({ messages: await listPitchMessages(thread.pitchId) });
  } catch (error) {
    console.error('Failed to load pitch messages.', error);
    return NextResponse.json({ error: 'Unable to load messages right now.' }, { status: 500 });
  }
}

/** Sends one message as the signed-in person; the sender is never taken from the body. */
export async function POST(request: Request, { params }: IdRouteContext) {
  const session = await getActingSession();

  if (!session.actorClerkId) {
    return NextResponse.json({ error: 'You must be signed in to send a message.' }, { status: 401 });
  }

  if (session.viewAs) {
    return NextResponse.json({ error: 'Viewing as another person is read-only.' }, { status: 403 });
  }

  const parsed = await readJsonBody(request, 'The message is not valid JSON.');
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  if (!isRecord(body)) {
    return NextResponse.json({ error: 'The message is invalid.' }, { status: 400 });
  }

  const text = typeof body.body === 'string' ? body.body.trim() : '';
  if (!text) {
    return NextResponse.json({ error: 'Write a message first.' }, { status: 400 });
  }

  try {
    const { id } = await params;
    const thread = await threadFor(id, session.actorClerkId);
    if ('error' in thread) return thread.error;

    const message = await createPitchMessage(thread.pitchId, thread.viewer.userId, text);

    if (!message) {
      return NextResponse.json({ error: 'Pitch not found.' }, { status: 404 });
    }

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    console.error('Failed to send a pitch message.', error);
    return NextResponse.json({ error: 'Unable to send your message right now.' }, { status: 500 });
  }
}
