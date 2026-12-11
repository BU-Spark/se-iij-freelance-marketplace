import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { readJsonBody } from '../../../lib/apiGuards';
import { listOrganizationPages, saveOrganizationPage } from '../../../lib/organizationPages';
import { REACH_LABEL, type OrgReach } from '../../dashboard/freelancer/organizations/constants';
import type { OrgDetails } from '../../organizations/signup/orgSignup';
import { validateOrgDetails } from '../../organizations/signup/orgSignup.validation';

export const runtime = 'nodejs';

const MAX_LENGTHS = { name: 120, website: 200, city: 120, tagline: 200, bio: 4000, rate: 80 };
const MAX_BEATS = 20;
const MAX_BEAT_LENGTH = 60;

/** The request body as trimmed details, or null when a field has the wrong type or is far too long */
function readDetails(body: unknown): OrgDetails | null {
  if (typeof body !== 'object' || body === null) return null;
  const input = body as Record<string, unknown>;

  const text = {} as Record<keyof typeof MAX_LENGTHS, string>;
  for (const [key, max] of Object.entries(MAX_LENGTHS) as [keyof typeof MAX_LENGTHS, number][]) {
    const value = input[key];
    if (typeof value !== 'string' || value.trim().length > max) return null;
    text[key] = value.trim();
  }

  const { reach, beats } = input;
  if (typeof reach !== 'string' || !Object.hasOwn(REACH_LABEL, reach)) return null;
  if (!Array.isArray(beats) || beats.length > MAX_BEATS) return null;
  if (!beats.every((beat) => typeof beat === 'string' && beat.trim() && beat.length <= MAX_BEAT_LENGTH)) return null;

  return { ...text, reach: reach as OrgReach, beats: beats as string[] };
}

/** Every posted newsroom page, for people picking one during onboarding or browsing organizations */
export async function GET() {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: 'Log in to see organizations.' }, { status: 401 });
  }

  try {
    const organizations = await listOrganizationPages();
    return NextResponse.json({
      organizations: organizations.map(({ id, name, city }) => ({ id, name, city })),
    });
  } catch (error) {
    console.error('Failed to load organizations.', error);
    return NextResponse.json({ error: 'Unable to load organizations right now.' }, { status: 500 });
  }
}

/** Posts the signed-in person's newsroom page so freelancers can read it */
export async function POST(request: Request) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: 'Log in to post your organization.' }, { status: 401 });
  }

  // A malformed body and a malformed shape answer with the same wording
  const parsed = await readJsonBody(request, 'Some of those details are missing or too long.');
  if (!parsed.ok) return parsed.response;

  const details = readDetails(parsed.body);
  if (!details) {
    return NextResponse.json({ error: 'Some of those details are missing or too long.' }, { status: 400 });
  }

  const [problem] = Object.values(validateOrgDetails(details));
  if (problem) {
    return NextResponse.json({ error: problem }, { status: 400 });
  }

  try {
    const organization = await saveOrganizationPage(userId, {
      ...details,
      website: details.website.replace(/^https?:\/\//i, '').replace(/\/$/, ''),
    });
    return NextResponse.json({ organization }, { status: 201 });
  } catch (error) {
    console.error('Failed to post the organization.', error);
    return NextResponse.json({ error: 'Unable to post your organization right now.' }, { status: 500 });
  }
}
