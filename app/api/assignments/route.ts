import { auth } from '@clerk/nextjs/server';
import { getActingUserId } from '../../../lib/viewAs';
import { NextResponse } from 'next/server';
import { readJsonBody } from '../../../lib/apiGuards';
import { db } from '../../../lib/db';
import { listDeskAssignments, loadAssignmentViewer } from '../../../lib/assignments';
import {
  combineLengthAndTime,
  parseAssignmentBody,
  parseInvitedUserIds,
  validateAssignment,
} from '../../utils/assignment.utils';
import { isRecord } from '../../utils/validation.utils';
import { toDeskAssignment } from '../../utils/dashboard.utils';
import type { PoolClient } from 'pg';

export const runtime = 'nodejs';

/** The next page of the desk's assignments; `?after=<id>` is the last one already on screen. */
export async function GET(request: Request) {
  const userId = await getActingUserId();

  if (!userId) {
    return NextResponse.json({ error: 'You must be signed in to see assignments.' }, { status: 401 });
  }

  try {
    const viewer = await loadAssignmentViewer(userId);
    const after = new URL(request.url).searchParams.get('after');
    const page = await listDeskAssignments(viewer, { after });

    return NextResponse.json({ items: page.items.map(toDeskAssignment), nextCursor: page.nextCursor });
  } catch (error) {
    console.error('Failed to load the next page of assignments.', error);
    return NextResponse.json({ error: 'Unable to load assignments right now.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: 'You must be signed in to create an assignment.' }, { status: 401 });
  }

  const parsed = await readJsonBody(request, 'The assignment payload is not valid JSON.');
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  if (!isRecord(body)) {
    return NextResponse.json({ error: 'The assignment payload is invalid.' }, { status: 400 });
  }

  const input = parseAssignmentBody(body);
  const errors = validateAssignment(input);
  if (Object.keys(errors).length > 0) {
    return NextResponse.json({ error: 'Please fix the highlighted fields.', errors }, { status: 400 });
  }

  const invitedUserIds = parseInvitedUserIds(body.invitedUserIds);
  if (!invitedUserIds) {
    return NextResponse.json({ error: 'Choose the freelancers to invite.' }, { status: 400 });
  }

  let client: PoolClient | undefined;

  try {
    client = await db.connect();
    const connection = client;
    await connection.query('BEGIN');

    // The author and their organization come from the session, never from the request body.
    const authorResult = await connection.query<{ id: string; roles: string[]; organization_id: string | null }>(
      `SELECT u.id, u.roles, e.organization_id
         FROM users u
         LEFT JOIN editors e ON e.user_id = u.id
        WHERE u.clerk_id = $1`,
      [userId]
    );
    const author = authorResult.rows[0];

    if (!author) {
      await connection.query('ROLLBACK');
      return NextResponse.json(
        {
          error: 'Finish onboarding before creating an assignment.',
          code: 'onboarding_required',
        },
        { status: 400 }
      );
    }

    if (!author.roles?.includes('editor')) {
      await connection.query('ROLLBACK');
      return NextResponse.json({ error: 'Only editors can create assignments.' }, { status: 403 });
    }

    // Invites decide whether the post is an open call or addressed to specific freelancers. Only
    // current freelancer accounts are accepted, so an id from another desk cannot be smuggled in.
    let invited: string[] = [];
    if (invitedUserIds.length > 0) {
      const invitees = await connection.query<{ id: string }>(
        `SELECT id FROM users WHERE id = ANY($1::uuid[]) AND 'freelancer' = ANY(roles)`,
        [invitedUserIds]
      );
      invited = invitees.rows.map((row) => row.id);

      if (invited.length !== invitedUserIds.length) {
        await connection.query('ROLLBACK');
        return NextResponse.json({ error: 'Invite freelancers from your roster.' }, { status: 400 });
      }
    }

    const inserted = await connection.query<{ id: string }>(
      `INSERT INTO assignments (
         organization_id, created_by_user_id, title, description, category, slug,
         contact, location, length, deadline, compensation, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id`,
      [
        author.organization_id,
        author.id,
        input.title,
        input.description,
        input.category,
        input.slug,
        input.contact,
        input.location,
        combineLengthAndTime(input.length, input.time),
        input.deadline ? new Date(input.deadline) : null,
        input.compensation,
        invited.length > 0 ? 'invited' : 'open',
      ]
    );

    if (invited.length > 0 && inserted.rows[0]) {
      await connection.query(
        `INSERT INTO assignment_invites (assignment_id, freelancer_user_id)
         SELECT $1, unnest($2::uuid[])
         ON CONFLICT DO NOTHING`,
        [inserted.rows[0].id, invited]
      );
    }

    await connection.query('COMMIT');
    return NextResponse.json({ saved: true, id: inserted.rows[0]?.id }, { status: 201 });
  } catch (error) {
    await client?.query('ROLLBACK');

    if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
      return NextResponse.json(
        { error: 'That slug is already used by another assignment.', errors: { slug: 'That slug is already used.' } },
        { status: 409 }
      );
    }

    console.error('Failed to create assignment.', error);
    return NextResponse.json({ error: 'Unable to create the assignment right now.' }, { status: 500 });
  } finally {
    client?.release();
  }
}
