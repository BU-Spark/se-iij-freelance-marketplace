import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { getApplication, saveApplicationFeedback, setApplicationStatus } from '../../../../../../lib/applications';
import { canEditAssignment, getAssignment, loadAssignmentViewer } from '../../../../../../lib/assignments';
import { applicationReviewId } from '../../../../../utils/application.utils';
import { STATUS_FOR_DECISION, isPitchFeedback, isPitchStatus } from '../../../../../utils/pitch.utils';
import { isRecord, UUID_PATTERN } from '../../../../../utils/validation.utils';

export const runtime = 'nodejs';

type ApplicantRouteContext = { params: Promise<{ id: string; freelancerId: string }> };

/**
 * Reviews one application: either sets its status or stores a decision with notes, which carries
 * the status with it. Only the editor who posted the assignment may do this.
 */
export async function PATCH(request: Request, { params }: ApplicantRouteContext) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: 'You must be signed in to review an application.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'The application payload is not valid JSON.' }, { status: 400 });
  }

  if (!isRecord(body)) {
    return NextResponse.json({ error: 'The application payload is invalid.' }, { status: 400 });
  }

  const { id, freelancerId } = await params;

  if (!UUID_PATTERN.test(freelancerId)) {
    return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
  }

  try {
    const [viewer, assignment] = await Promise.all([loadAssignmentViewer(userId), getAssignment(id)]);

    // Same answer for "missing" and "someone else's" so ids from other desks do not leak
    if (!assignment || !canEditAssignment(viewer, assignment)) {
      return NextResponse.json({ error: 'Assignment not found.' }, { status: 404 });
    }

    if (!(await getApplication(assignment.id, freelancerId))) {
      return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
    }

    const reviewId = applicationReviewId(assignment.id, freelancerId);

    // Feedback wins when both are sent, because a decision always moves the status too
    if ('feedback' in body) {
      if (!isPitchFeedback(body.feedback)) {
        return NextResponse.json({ error: 'The application feedback is invalid.' }, { status: 400 });
      }

      if (!(await saveApplicationFeedback(assignment.id, freelancerId, body.feedback))) {
        return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
      }

      return NextResponse.json({ id: reviewId, status: STATUS_FOR_DECISION[body.feedback.decision] });
    }

    if (!isPitchStatus(body.status)) {
      return NextResponse.json({ error: 'Choose a valid application status.' }, { status: 400 });
    }

    if (!(await setApplicationStatus(assignment.id, freelancerId, body.status))) {
      return NextResponse.json({ error: 'Application not found.' }, { status: 404 });
    }

    return NextResponse.json({ id: reviewId, status: body.status });
  } catch (error) {
    console.error('Failed to update an application.', error);
    return NextResponse.json({ error: 'Unable to update the application right now.' }, { status: 500 });
  }
}
