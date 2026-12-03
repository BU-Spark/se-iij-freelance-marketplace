/*
 * Temporary sample assignments for the sample newsrooms on the Organizations page, listed on the
 * freelancer desk alongside the ones editors posted. All fictional, and never stored in the database.
 */
import { organizationName } from '../utils/organization.utils';
import { assignmentDrawerHref, toDeskAssignment } from '../utils/dashboard.utils';
import type { Assignment } from '../types/assignments.types';
import type { DeskAssignment } from '../types/dashboard.types';

const PREFIX = 'sample-';

export const isSampleAssignment = (id: string) => id.startsWith(PREFIX);

type Sample = Pick<
  Assignment,
  'organizationId' | 'title' | 'description' | 'category' | 'contact' | 'location' | 'length' | 'compensation'
> & {
  slug: string;
  /** days from today, so the deadlines never go stale */
  dueIn: number;
  /** open unless the viewer was invited to it or is already working on it */
  status?: 'invited' | 'assigned';
  urgent?: boolean;
};

const SAMPLES: Sample[] = [
  {
    slug: 'council-budget',
    organizationId: 'meridian',
    title: 'What the new city budget cuts from neighborhood libraries',
    description:
      'The adopted budget trims weekend hours at branch libraries. We want a reported piece from two or three affected neighborhoods: who uses those hours, what the branches say they will drop, and which council members pushed back. Include at least one on-the-record library staffer or union representative.',
    category: 'Reporting/Writing',
    contact: 'Dana Okafor',
    location: 'New York, NY',
    length: '1200 words / 10 hours',
    compensation: '$1,200 flat',
    dueIn: 6,
    urgent: true,
  },
  {
    slug: 'housing-court',
    organizationId: 'meridian',
    title: 'A morning in Bronx housing court',
    description:
      'A scene-driven feature following tenants and attorneys through one morning of eviction cases. We are looking for a reporter comfortable working in the courthouse and following up with people afterwards. Pair it with recent filing numbers from the state court data.',
    category: 'Reporting/Writing',
    contact: 'Luis Ferreira',
    location: 'Bronx, NY',
    length: '1800 words / 16 hours',
    compensation: '$1.10 / word',
    dueIn: 18,
  },
  {
    slug: 'campaign-finance-edit',
    organizationId: 'meridian',
    title: 'Line edit and fact-check: campaign finance investigation',
    description:
      'A 3,000-word investigation needs a second set of eyes before legal review. Check every figure against the filings we provide, flag unsupported claims and tighten the structure of the middle section.',
    category: 'Editing',
    contact: 'Luis Ferreira',
    location: 'Remote',
    length: '3000 words / 12 hours',
    compensation: '$55 / hour',
    dueIn: 4,
  },
  {
    slug: 'night-trains',
    organizationId: 'crosswind',
    title: 'Who gets to ride Europe’s new night trains?',
    description:
      'A narrative feature aboard one of the revived sleeper routes: the passengers, the crews and the economics that decide whether the line survives. Applicants should name the route they plan to ride and the access they already have.',
    category: 'Reporting/Writing',
    contact: 'Hanna Vogel',
    location: 'Berlin or along the route',
    length: '3500 words / 30 hours',
    compensation: '€2,100 plus travel',
    dueIn: 35,
  },
  {
    slug: 'port-photo-essay',
    organizationId: 'crosswind',
    title: 'Photo essay: the last shift at a coal port',
    description:
      'Twelve to fifteen edited frames with captions documenting a port as it winds down coal handling. We want workers at the center, with signed releases for anyone identifiable.',
    category: 'Visuals',
    contact: 'Hanna Vogel',
    location: 'Hamburg, Germany',
    length: '15 photos / 2 days',
    compensation: '€900 flat',
    dueIn: 21,
    status: 'invited',
  },
  {
    slug: 'clinic-algorithms',
    organizationId: 'signal',
    title: 'The scheduling software deciding who gets a clinic appointment',
    description:
      'Investigate how automated scheduling tools rank patients at community clinics. We have two tips and a starter set of procurement records. You will work with our data editor, and every claim goes through fact-check.',
    category: 'Reporting/Writing',
    contact: 'Ruth Adeyemi',
    location: 'Remote (US)',
    length: '2500 words / 40 hours',
    compensation: '$2,500 flat',
    dueIn: 42,
  },
  {
    slug: 'privacy-explainer',
    organizationId: 'signal',
    title: 'Explainer: what your health app can legally share',
    description:
      'A plain-language guide to what health privacy law does and does not cover for consumer apps, with a checklist readers can use. Needs two independent expert reviewers quoted.',
    category: 'Reporting/Writing',
    contact: 'Ruth Adeyemi',
    location: 'Remote (US)',
    length: '1000 words / 8 hours',
    compensation: '$700 flat',
    dueIn: 11,
  },
  {
    slug: 'newsletter-growth',
    organizationId: 'signal',
    title: 'Plan a reader survey for our twice-weekly newsletter',
    description:
      'Design a short reader survey, run it across two sends and deliver a summary of what subscribers want more and less of, with three concrete recommendations.',
    category: 'Audience Engagement',
    contact: 'Ruth Adeyemi',
    location: 'Remote (US)',
    length: '20 hours',
    compensation: '$50 / hour',
    dueIn: 9,
    status: 'assigned',
  },
  {
    slug: 'chip-towns',
    organizationId: 'broadsheet',
    title: 'The Japanese towns rebuilding around chip plants',
    description:
      'Report on how new semiconductor plants are changing rents, schools and hiring in a regional town. Japanese language ability or a confirmed interpreter is required.',
    category: 'Reporting/Writing',
    contact: 'Kenji Mori',
    location: 'Kumamoto, Japan',
    length: '1500 words / 20 hours',
    compensation: '$0.85 / word',
    dueIn: 27,
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;

/** Deadlines fall at 5 PM, the given number of days from `now` */
function deadlineIn(days: number, now: Date) {
  const date = new Date(now.getTime() + days * DAY_MS);
  date.setHours(17, 0, 0, 0);
  return date;
}

function toAssignment(sample: Sample, now: Date): Assignment {
  const posted = new Date(now.getTime() - 3 * DAY_MS);
  return {
    id: `${PREFIX}${sample.slug}`,
    slug: sample.slug,
    organizationId: sample.organizationId,
    createdByUserId: `${PREFIX}editor`,
    title: sample.title,
    description: sample.description,
    category: sample.category,
    contact: sample.contact,
    location: sample.location,
    length: sample.length,
    compensation: sample.compensation,
    deadline: deadlineIn(sample.dueIn, now),
    status: sample.status ?? 'open',
    createdAt: posted,
    updatedAt: posted,
  };
}

/** One sample in full, for the assignment drawer; null when the id is not a sample */
export function findSampleAssignment(id: string, now: Date = new Date()): Assignment | null {
  const sample = SAMPLES.find((item) => `${PREFIX}${item.slug}` === id);
  return sample ? toAssignment(sample, now) : null;
}

/** The samples as task cards. Invited and in-progress ones are addressed to the freelancer looking. */
export function listSampleTasks(freelancerId: string, now: Date = new Date()): DeskAssignment[] {
  return SAMPLES.map((sample) => {
    const task = toDeskAssignment(toAssignment(sample, now));
    return {
      ...task,
      // the card has no newsroom line of its own, so it sits beside the editor's name
      contact: { name: sample.contact, desk: organizationName(sample.organizationId) ?? undefined },
      urgent: sample.urgent,
      invitedIds: sample.status === 'invited' ? [freelancerId] : [],
      assignedToId: sample.status === 'assigned' ? freelancerId : undefined,
      href: assignmentDrawerHref('/dashboard/freelancer', task.id),
    };
  });
}
