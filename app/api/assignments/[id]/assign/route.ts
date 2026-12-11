import { auth } from '@clerk/nextjs/server';
import { UUID_PATTERN } from '../../../../utils/validation.utils';
import { NextResponse } from 'next/server';
import { db } from '../../../../../lib/db';
import { readJsonBody } from '../../../../../lib/apiGuards';
import {
  assignFreelancer,
  canEditAssignment,
  getAssignment,
  loadAssignmentViewer,
} from '../../../../../lib/assignments';
import type { IdRouteContext } from '../../../../types/route.types';

export const runtime = 'nodejs';

/**
 * Assigns a freelancer to an assignment. Only the editor who posted it may do this, and only
 * freelancers who finished onboarding can be picked — the body never decides either.
 * Roster membership is not checked: saving someone is a favorite, not a gate on assignment work.
 */
export async function POST(request: Request, { params }: IdRouteContext) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: 'You must be signed in to assign an assignment.' }, { status: 401 });
  }

  const parsed = await readJsonBody(request, 'The assignment payload is not valid JSON.');
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const memberId = typeof body === 'object' && body !== null ? (body as { memberId?: unknown }).memberId : undefined;

  if (typeof memberId !== 'string' || !UUID_PATTERN.test(memberId)) {
    return NextResponse.json({ error: 'Pick a freelancer to assign.' }, { status: 400 });
  }

  const { id } = await params;

  try {
    const [viewer, existing] = await Promise.all([loadAssignmentViewer(userId), getAssignment(id)]);

    // Same answer for "missing" and "someone else's" so ids from other organizations don't leak
    if (!existing || !viewer || !canEditAssignment(viewer, existing)) {
      return NextResponse.json({ error: 'Assignment not found.' }, { status: 404 });
    }

    // The deadline has passed, so the post is closed: give it a new deadline before handing it out
    if (existing.status === 'closed') {
      return NextResponse.json(
        { error: 'This assignment is closed. Move its deadline to reopen it.' },
        { status: 409 }
      );
    }

    const freelancer = await db.query<{ id: string }>(
      `SELECT id FROM users WHERE id = $1 AND 'freelancer' = ANY(roles)`,
      [memberId]
    );

    if (!freelancer.rowCount) {
      return NextResponse.json({ error: 'That person is not a freelancer.' }, { status: 400 });
    }

    const assigned = await assignFreelancer(existing.id, memberId);

    if (!assigned) {
      return NextResponse.json({ error: 'Assignment not found.' }, { status: 404 });
    }

    return NextResponse.json({
      saved: true,
      assignment: { id: assigned.id, status: assigned.status, assignedToId: assigned.assignedToUserId },
    });
  } catch (error) {
    console.error('Failed to assign the assignment.', error);
    return NextResponse.json({ error: 'Unable to assign this assignment right now.' }, { status: 500 });
  }
}
