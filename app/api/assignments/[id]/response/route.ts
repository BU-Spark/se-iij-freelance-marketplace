import { NextResponse } from 'next/server';
import { getActingSession } from '../../../../../lib/viewAs';
import { readJsonBody } from '../../../../../lib/apiGuards';
import {
  canAnswerAssignment,
  deleteAssignmentResponse,
  getAssignment,
  loadAssignmentViewer,
  saveAssignmentResponse,
  type AssignmentViewer,
} from '../../../../../lib/assignments';
import { parseAssignmentResponseInput } from '../../../../utils/assignment.utils';
import { isRecord } from '../../../../utils/validation.utils';
import type { IdRouteContext } from '../../../../types/route.types';

export const runtime = 'nodejs';

/** A write is refused before the assignment is read: viewing as someone else is read-only. */
type FreelancerWrite = { blocked: NextResponse } | { viewer: AssignmentViewer };

async function authorizeFreelancer(): Promise<FreelancerWrite> {
  const session = await getActingSession();

  if (!session.actorClerkId) {
    return {
      blocked: NextResponse.json({ error: 'You must be signed in to answer an assignment.' }, { status: 401 }),
    };
  }

  if (session.viewAs) {
    return { blocked: NextResponse.json({ error: 'Viewing as another person is read-only.' }, { status: 403 }) };
  }

  const viewer = await loadAssignmentViewer(session.actorClerkId);

  if (!viewer?.roles.includes('freelancer')) {
    return { blocked: NextResponse.json({ error: 'Only freelancers answer assignments.' }, { status: 403 }) };
  }

  return { viewer };
}

/**
 * Saves the freelancer's answer to an assignment they were shown. The body only chooses how to
 * answer; the account and the time come from the session and the server.
 */
export async function PUT(request: Request, { params }: IdRouteContext) {
  try {
    const gate = await authorizeFreelancer();
    if ('blocked' in gate) return gate.blocked;

    const parsed = await readJsonBody(request, 'The answer is not valid JSON.');
    if (!parsed.ok) return parsed.response;
    const body = parsed.body;

    if (!isRecord(body)) {
      return NextResponse.json({ error: 'The answer is invalid.' }, { status: 400 });
    }

    const input = parseAssignmentResponseInput(body);
    if (!input) {
      return NextResponse.json({ error: 'Choose how to answer this assignment.' }, { status: 400 });
    }

    const { id } = await params;
    const existing = await getAssignment(id);

    if (!existing) {
      return NextResponse.json({ error: 'Assignment not found.' }, { status: 404 });
    }

    if (!canAnswerAssignment(gate.viewer, existing)) {
      return NextResponse.json({ error: 'This assignment is no longer taking answers.' }, { status: 409 });
    }

    const saved = await saveAssignmentResponse(existing.id, gate.viewer.userId, input);

    if (!saved) {
      return NextResponse.json({ error: 'Assignment not found.' }, { status: 404 });
    }

    return NextResponse.json({ response: saved });
  } catch (error) {
    console.error('Failed to save an assignment answer.', error);
    return NextResponse.json({ error: 'Unable to save your answer right now.' }, { status: 500 });
  }
}

/** Takes back an answer, so the freelancer can reconsider a declined assignment. */
export async function DELETE(_request: Request, { params }: IdRouteContext) {
  try {
    const gate = await authorizeFreelancer();
    if ('blocked' in gate) return gate.blocked;

    const { id } = await params;

    if (!(await deleteAssignmentResponse(id, gate.viewer.userId))) {
      return NextResponse.json({ error: 'No answer to withdraw.' }, { status: 404 });
    }

    return NextResponse.json({ withdrawn: true });
  } catch (error) {
    console.error('Failed to withdraw an assignment answer.', error);
    return NextResponse.json({ error: 'Unable to withdraw your answer right now.' }, { status: 500 });
  }
}
