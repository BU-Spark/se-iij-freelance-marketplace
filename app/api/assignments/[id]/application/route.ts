import { NextResponse } from 'next/server';
import { getActingSession } from '../../../../../lib/viewAs';
import { deleteApplication, saveApplication } from '../../../../../lib/applications';
import { readJsonBody, refuse } from '../../../../../lib/apiGuards';
import {
  getAssignment,
  loadAssignmentViewer,
  canAnswerAssignment,
  type AssignmentViewer,
} from '../../../../../lib/assignments';
import { readApplication } from '../../../../components/ApplyPanel/application.utils';
import { isRecord } from '../../../../utils/validation.utils';
import type { IdRouteContext } from '../../../../types/route.types';

export const runtime = 'nodejs';

type Gate = { blocked: NextResponse } | { viewer: AssignmentViewer };

async function authorizeFreelancer(): Promise<Gate> {
  const session = await getActingSession();

  if (!session.actorClerkId) return { blocked: refuse('You must be signed in to apply.', 401) };
  if (session.viewAs) return { blocked: refuse('Viewing as another person is read-only.', 403) };

  const viewer = await loadAssignmentViewer(session.actorClerkId);
  if (!viewer?.roles.includes('freelancer')) return { blocked: refuse('Only freelancers can apply.', 403) };

  return { viewer };
}

/** Sends or updates the signed-in freelancer's application; the applicant never comes from the body */
export async function PUT(request: Request, { params }: IdRouteContext) {
  try {
    const gate = await authorizeFreelancer();
    if ('blocked' in gate) return gate.blocked;

    const parsed = await readJsonBody(request, 'The application is invalid.');
    if (!parsed.ok) return parsed.response;

    const body = parsed.body;
    if (!isRecord(body)) return refuse('The application is invalid.', 400);

    const { id } = await params;
    const assignment = await getAssignment(id);
    if (!assignment) return refuse('Assignment not found.', 404);

    // open work is open to every freelancer; invite-only work only to the people invited
    if (!canAnswerAssignment(gate.viewer, assignment)) {
      return refuse('This assignment is no longer taking applications.', 409);
    }
    if (assignment.createdByUserId === gate.viewer.userId) return refuse('You posted this assignment.', 409);

    const read = readApplication(body, assignment);
    if ('error' in read) return refuse(read.error, 400);

    const saved = await saveApplication(assignment.id, gate.viewer.userId, read.input);
    if (!saved) return refuse('Assignment not found.', 404);

    return NextResponse.json({ application: saved });
  } catch (error) {
    console.error('Failed to save an application.', error);
    return refuse('Unable to send your application right now.', 500);
  }
}

/** Withdraws the signed-in freelancer's application */
export async function DELETE(_request: Request, { params }: IdRouteContext) {
  try {
    const gate = await authorizeFreelancer();
    if ('blocked' in gate) return gate.blocked;

    const { id } = await params;
    if (!(await deleteApplication(id, gate.viewer.userId))) return refuse('No application to withdraw.', 404);

    return NextResponse.json({ withdrawn: true });
  } catch (error) {
    console.error('Failed to withdraw an application.', error);
    return refuse('Unable to withdraw your application right now.', 500);
  }
}
