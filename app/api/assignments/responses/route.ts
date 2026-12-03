import { NextResponse } from 'next/server';
import { getActingUserId } from '../../../../lib/viewAs';
import { listAssignmentResponses, loadAssignmentViewer } from '../../../../lib/assignments';

export const runtime = 'nodejs';

/** Every answer the signed-in freelancer has saved; editors have nothing to answer. */
export async function GET() {
  const userId = await getActingUserId();

  if (!userId) {
    return NextResponse.json({ error: 'You must be signed in to see your answers.' }, { status: 401 });
  }

  try {
    const viewer = await loadAssignmentViewer(userId);

    if (!viewer?.roles.includes('freelancer')) {
      return NextResponse.json({ error: 'Only freelancers answer assignments.' }, { status: 403 });
    }

    return NextResponse.json({ responses: await listAssignmentResponses(viewer.userId) });
  } catch (error) {
    console.error('Failed to load assignment answers.', error);
    return NextResponse.json({ error: 'Unable to load your answers right now.' }, { status: 500 });
  }
}
