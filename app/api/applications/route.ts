import { NextResponse } from 'next/server';
import { listApplicantUpdates } from '../../../lib/applications';
import { loadAssignmentViewer } from '../../../lib/assignments';
import { getActingUserId } from '../../../lib/viewAs';

export const runtime = 'nodejs';

/** Applicants on the assignments the signed-in editor posted; the header inbox polls this */
export async function GET() {
  const userId = await getActingUserId();
  if (!userId) return NextResponse.json({ error: 'You must be signed in to see applications.' }, { status: 401 });

  try {
    const viewer = await loadAssignmentViewer(userId);
    if (!viewer?.roles.includes('editor')) return NextResponse.json({ items: [] });

    return NextResponse.json({ items: await listApplicantUpdates(viewer.userId) });
  } catch (error) {
    console.error('Failed to load applications.', error);
    return NextResponse.json({ error: 'Unable to load applications right now.' }, { status: 500 });
  }
}
