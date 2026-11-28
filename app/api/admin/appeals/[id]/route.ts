import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { setAppealStatus, type AppealDecision } from '../../../../../lib/appeals';
import { isSignedInUserAdmin } from '../../../../../lib/auth';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ id: string }> };

/** Letting the person back in is a separate decision, made on the account itself */
const DECISIONS: AppealDecision[] = ['resolved', 'dismissed'];

const isDecision = (value: unknown): value is AppealDecision =>
  typeof value === 'string' && DECISIONS.includes(value as AppealDecision);

/**
 * Settles an appeal without touching the account. Middleware guards the /admin pages and not /api,
 * so the team check lives here and fails closed.
 */
export async function PATCH(request: Request, { params }: RouteContext) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: 'You must be signed in to settle an appeal.' }, { status: 401 });
  }

  try {
    if (!(await isSignedInUserAdmin())) {
      return NextResponse.json({ error: 'Only the Story Match team can settle appeals.' }, { status: 403 });
    }
  } catch (error) {
    console.error('Could not check whether this person may settle appeals.', error);
    return NextResponse.json({ error: 'Only the Story Match team can settle appeals.' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'The appeal update is not valid JSON.' }, { status: 400 });
  }

  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return NextResponse.json({ error: 'The appeal update is invalid.' }, { status: 400 });
  }

  const { status } = body as { status?: unknown };

  if (!isDecision(status)) {
    return NextResponse.json({ error: 'Choose a valid appeal decision.' }, { status: 400 });
  }

  const { id } = await params;

  try {
    const settled = await setAppealStatus(id, status);

    if (!settled) {
      return NextResponse.json({ error: 'Appeal not found, or it is already settled.' }, { status: 404 });
    }

    return NextResponse.json({ settled: true });
  } catch (error) {
    console.error('Failed to settle an appeal.', error);
    return NextResponse.json({ error: 'Unable to settle this appeal right now.' }, { status: 500 });
  }
}
