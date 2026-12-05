import { NextResponse } from 'next/server';
import { listApplicants } from '../../../../../lib/applications';
import { canEditAssignment, getAssignment, loadAssignmentViewer } from '../../../../../lib/assignments';
import { getActingUserId } from '../../../../../lib/viewAs';
import type { IdRouteContext } from '../../../../types/route.types';

export const runtime = 'nodejs';

/** Who put themselves forward for an assignment. Only the editor who posted it may read this. */
export async function GET(_request: Request, { params }: IdRouteContext) {
  const userId = await getActingUserId();
  if (!userId) return NextResponse.json({ error: 'You must be signed in to see applicants.' }, { status: 401 });

  try {
    const { id } = await params;
    const [viewer, assignment] = await Promise.all([loadAssignmentViewer(userId), getAssignment(id)]);

    // Same answer for "missing" and "someone else's", so ids do not leak
    if (!assignment || !canEditAssignment(viewer, assignment)) {
      return NextResponse.json({ error: 'Assignment not found.' }, { status: 404 });
    }

    return NextResponse.json({ applicants: await listApplicants(assignment.id) });
  } catch (error) {
    console.error('Failed to load applicants.', error);
    return NextResponse.json({ error: 'Unable to load applicants right now.' }, { status: 500 });
  }
}
