import { NextResponse } from 'next/server';
import { readJsonBody, refuse, requireTeam } from '../../../../lib/apiGuards';
import { saveHomepageCopy, type HomepageCopy } from '../../../../lib/homepageCopy';
import { isRecord } from '../../../utils/validation.utils';

export const runtime = 'nodejs';

/**
 * Middleware guards the /admin pages, not /api, so the team check lives here and fails closed.
 * Returns the response to send when the caller may not change the homepage.
 */
const homepageGuard = {
  signedOut: 'You must be signed in to change the homepage copy.',
  forbidden: 'Only the Story Match team can change the homepage copy.',
  failure: 'Could not check whether this person may change the homepage copy.',
};

/** Reads the four hero lines from a request body, or says what is missing */
function readHomepageCopy(body: unknown): { copy: HomepageCopy } | { error: string } {
  if (!isRecord(body)) {
    return { error: 'Send the homepage copy.' };
  }

  const { eyebrow, headline, highlightedLine, blurb } = body;

  if (typeof eyebrow !== 'string') return { error: 'Add the eyebrow line, or leave it blank to hide it.' };
  if (typeof headline !== 'string') return { error: 'Add a headline.' };
  if (typeof highlightedLine !== 'string') return { error: 'Add the highlighted headline line.' };
  if (typeof blurb !== 'string') return { error: 'Add a blurb.' };

  const copy: HomepageCopy = {
    eyebrow: eyebrow.trim(),
    headline: headline.trim(),
    highlightedLine: highlightedLine.trim(),
    blurb: blurb.trim(),
  };

  // The eyebrow may be blank (the homepage hides it); the other three are the substance of the hero
  if (!copy.headline || !copy.highlightedLine || !copy.blurb) {
    return { error: 'The headline, highlighted line and blurb cannot be blank.' };
  }

  return { copy };
}

/** Replaces the welcome copy the public homepage shows */
export async function PUT(request: Request) {
  const guard = await requireTeam(homepageGuard);
  if (!guard.allowed) return guard.response;

  const parsed = await readJsonBody(request, 'The homepage copy is not valid JSON.');
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  const result = readHomepageCopy(body);
  if ('error' in result) return refuse(result.error, 400);

  try {
    const copy = await saveHomepageCopy(result.copy);
    return NextResponse.json({ copy });
  } catch (error) {
    console.error('Failed to save the homepage copy.', error);
    return refuse('Unable to save the homepage copy right now.', 500);
  }
}
