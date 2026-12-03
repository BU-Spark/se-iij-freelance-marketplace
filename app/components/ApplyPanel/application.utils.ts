import type { Application, ApplicationInput } from '../../types/applications.types';
import type { Assignment } from '../../types/assignments.types';

export const MAX_SAMPLES = 3;
export const MAX_NOTE = 1000;
const MAX_RATE = 100;

/** What a freelancer fills in to apply */
export type ApplicationDraft = {
  note: string;
  /** links to published work; always at least one box, even when empty */
  samples: string[];
  rateChoice: 'listed' | 'other';
  /** their own rate, used when the listed pay doesn't suit them or none was listed */
  rate: string;
  meetsDeadline: boolean;
};

export type ApplicationErrors = {
  note?: string;
  /** one entry per sample box */
  samples?: (string | undefined)[];
  rate?: string;
  meetsDeadline?: string;
};

export const emptyDraft = (samples: string[] = []): ApplicationDraft => ({
  note: '',
  samples: samples.length ? [...samples] : [''],
  rateChoice: 'listed',
  rate: '',
  meetsDeadline: false,
});

/** "example.com/story" → "https://example.com/story"; null when it isn't a web address */
export function toWebAddress(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.') ? url.href : null;
  } catch {
    return null;
  }
}

export function validateApplication(draft: ApplicationDraft, needs: { deadline: boolean }): ApplicationErrors {
  const errors: ApplicationErrors = {};

  if (!draft.note.trim()) errors.note = 'Tell the editor why you are a good fit.';

  const hasSample = draft.samples.some((sample) => sample.trim());
  const samples = draft.samples.map((sample, index) => {
    if (!sample.trim()) return !hasSample && index === 0 ? 'Add at least one link to your work.' : undefined;
    return toWebAddress(sample) ? undefined : 'Enter a web address, like example.com/my-story.';
  });
  if (samples.some(Boolean)) errors.samples = samples;

  if (draft.rateChoice === 'other' && !draft.rate.trim()) errors.rate = 'Enter the rate you want.';
  if (needs.deadline && !draft.meetsDeadline) errors.meetsDeadline = 'Confirm you can meet the deadline.';

  return errors;
}

const asText = (value: unknown) => (typeof value === 'string' ? value : '');

/** What gets stored for a filled-in form: tidy links, and a rate only when one is being proposed */
export function toApplicationInput(draft: ApplicationDraft, assignment: Assignment): ApplicationInput {
  const accepts = Boolean(assignment.compensation.trim()) && draft.rateChoice === 'listed';
  return {
    note: draft.note.trim(),
    samples: draft.samples.map(toWebAddress).filter((sample): sample is string => sample !== null),
    rate: accepts ? '' : draft.rate.trim(),
  };
}

/** A saved application back as the form's answers, so it can be viewed and edited */
export const toDraft = ({ note, samples, rate }: Application): ApplicationDraft => ({
  note,
  samples: samples.length ? [...samples] : [''],
  rateChoice: rate ? 'other' : 'listed',
  rate,
  meetsDeadline: true,
});

/** Reads a request body with the same checks the form runs, so the API is never looser than it */
export function readApplication(
  body: Record<string, unknown>,
  assignment: Assignment
): { input: ApplicationInput } | { error: string } {
  const draft: ApplicationDraft = {
    note: asText(body.note),
    samples: Array.isArray(body.samples) ? body.samples.map(asText) : [],
    rateChoice: body.rateChoice === 'other' ? 'other' : 'listed',
    rate: asText(body.rate),
    meetsDeadline: body.meetsDeadline === true,
  };

  if (draft.note.length > MAX_NOTE || draft.samples.length > MAX_SAMPLES || draft.rate.length > MAX_RATE) {
    return { error: 'The application is too long.' };
  }
  if (!draft.samples.some((sample) => sample.trim())) return { error: 'Add at least one link to your work.' };

  const errors = validateApplication(draft, { deadline: Boolean(assignment.deadline) });
  const problem = errors.note ?? errors.samples?.find(Boolean) ?? errors.rate ?? errors.meetsDeadline;
  return problem ? { error: problem } : { input: toApplicationInput(draft, assignment) };
}
