import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { db } from '../../../../lib/db';
import { readJsonBody } from '../../../../lib/apiGuards';
import { canEditAssignment, deleteAssignment, getAssignment, loadAssignmentViewer } from '../../../../lib/assignments';
import { combineLengthAndTime, parseAssignmentBody, validateAssignment } from '../../../utils/assignment.utils';
import { isRecord } from '../../../utils/validation.utils';
import type { IdRouteContext } from '../../../types/route.types';

export const runtime = 'nodejs';

/** Deletes an assignment. Only the editor who posted it may do this; a freelancer never may. */
export async function DELETE(_request: Request, { params }: IdRouteContext) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: 'You must be signed in to delete an assignment.' }, { status: 401 });
  }

  const { id } = await params;

  try {
    const [viewer, existing] = await Promise.all([loadAssignmentViewer(userId), getAssignment(id)]);

    // Same answer for "missing" and "someone else's" so ids from other organizations don't leak
    if (!existing || !viewer || !canEditAssignment(viewer, existing)) {
      return NextResponse.json({ error: 'Assignment not found.' }, { status: 404 });
    }

    if (!(await deleteAssignment(existing.id))) {
      return NextResponse.json({ error: 'Assignment not found.' }, { status: 404 });
    }

    return NextResponse.json({ deleted: true, id: existing.id });
  } catch (error) {
    console.error('Failed to delete assignment.', error);
    return NextResponse.json({ error: 'Unable to delete the assignment right now.' }, { status: 500 });
  }
}

/** Updates an assignment. Only the editor who posted it may do this; a freelancer never may. */
export async function PATCH(request: Request, { params }: IdRouteContext) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: 'You must be signed in to edit an assignment.' }, { status: 401 });
  }

  const parsed = await readJsonBody(request, 'The assignment payload is not valid JSON.');
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  if (!isRecord(body)) {
    return NextResponse.json({ error: 'The assignment payload is invalid.' }, { status: 400 });
  }

  const { id } = await params;

  try {
    const [viewer, existing] = await Promise.all([loadAssignmentViewer(userId), getAssignment(id)]);

    // Same answer for "missing" and "someone else's" so ids from other organizations don't leak
    if (!existing || !viewer || !canEditAssignment(viewer, existing)) {
      return NextResponse.json({ error: 'Assignment not found.' }, { status: 404 });
    }

    // The slug is the assignment's stable identifier, so an edit keeps the one it was posted with
    const input = { ...parseAssignmentBody(body), slug: existing.slug };
    // an edit may keep a deadline that has already passed, so a closed post stays editable
    const errors = validateAssignment(input, { previousDeadline: existing.deadline });
    if (Object.keys(errors).length > 0) {
      return NextResponse.json({ error: 'Please fix the highlighted fields.', errors }, { status: 400 });
    }

    const updated = await db.query<{ id: string }>(
      `UPDATE assignments
          SET title = $2, description = $3, category = $4, contact = $5, location = $6,
              length = $7, deadline = $8, compensation = $9, updated_at = NOW()
        WHERE id = $1
        RETURNING id`,
      [
        existing.id,
        input.title,
        input.description,
        input.category,
        input.contact,
        input.location,
        combineLengthAndTime(input.length, input.time),
        input.deadline ? new Date(input.deadline) : null,
        input.compensation,
      ]
    );

    if (!updated.rowCount) {
      return NextResponse.json({ error: 'Assignment not found.' }, { status: 404 });
    }

    // An edited post starts fresh for anyone who passed: dropping their declines lets it reach them again.
    await db.query("DELETE FROM assignment_responses WHERE assignment_id = $1 AND kind = 'declined'", [existing.id]);

    return NextResponse.json({ saved: true, id: existing.id });
  } catch (error) {
    console.error('Failed to update assignment.', error);
    return NextResponse.json({ error: 'Unable to save the assignment right now.' }, { status: 500 });
  }
}
