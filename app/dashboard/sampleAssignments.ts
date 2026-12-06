/*
 * Temporary sample assignments for one fictional newsroom, listed on the editor desk alongside the
 * real ones. All fictional, and never stored in the database. Freelancers only see real assignments.
 */
import { toDeskAssignment } from '../utils/dashboard.utils';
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
  /** open unless someone was invited to it or is already working on it */
  status?: 'invited' | 'assigned';
  urgent?: boolean;
  /** sample candidates, by the end of their id, who signalled interest, were invited or took it on */
  interested?: string[];
  invited?: string[];
  assignee?: string;
};

const SAMPLES: Sample[] = [
  {
    slug: 'council-budget',
    interested: ['andre', 'maya', 'tunde'],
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
    interested: ['sofia', 'maya'],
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
    interested: ['tunde'],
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
    slug: 'subway-accessibility',
    organizationId: 'meridian',
    title: 'Which subway elevators fail most, and who gets stranded',
    description:
      'Analyze a year of elevator outage records, then ride the worst-affected lines with people who depend on them. A short methods note should accompany the piece.',
    category: 'Reporting/Writing',
    contact: 'Dana Okafor',
    location: 'New York, NY',
    length: '1500 words / 18 hours',
    compensation: '$1.15 / word',
    dueIn: 15,
    status: 'invited',
    invited: ['maya', 'tunde'],
  },
  {
    slug: 'primary-turnout',
    organizationId: 'meridian',
    title: 'Primary turnout, block by block',
    description:
      'Map turnout against the last two primaries and report from the neighborhoods that moved most. Coordinate with the politics desk on filing times.',
    category: 'Reporting/Writing',
    contact: 'Dana Okafor',
    location: 'New York, NY',
    length: '900 words / 12 hours',
    compensation: '$950 flat',
    dueIn: 5,
    status: 'assigned',
    assignee: 'andre',
  },
  {
    slug: 'rikers-portraits',
    organizationId: 'meridian',
    title: 'Portraits of families waiting at the Rikers bus stop',
    description:
      'A small portrait series with short captions, photographed with informed consent on two weekend mornings.',
    category: 'Visuals',
    contact: 'Luis Ferreira',
    location: 'Queens, NY',
    length: '8 photos / 8 hours',
    compensation: '$700 flat',
    dueIn: 12,
    status: 'assigned',
    assignee: 'leila',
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

/** The newsroom whose samples fill the editor desk */
const DESK_ORGANIZATION = 'meridian';

const candidateId = (name: string) => `sample-freelancer-${name}`;

/** One newsroom's samples as the editor sees them: who is interested, invited or on the job */
export function listSampleDeskTasks(now: Date = new Date()): DeskAssignment[] {
  return SAMPLES.filter((sample) => sample.organizationId === DESK_ORGANIZATION).map((sample) => ({
    ...toDeskAssignment(toAssignment(sample, now)),
    urgent: sample.urgent,
    interestedIds: sample.interested?.map(candidateId) ?? [],
    invitedIds: sample.invited?.map(candidateId) ?? [],
    assignedToId: sample.assignee ? candidateId(sample.assignee) : undefined,
  }));
}
