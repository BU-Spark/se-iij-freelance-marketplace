/*
 * Temporary sample assignments for the sample newsrooms on the Organizations page, listed on the
 * freelancer and editor desks alongside the real ones. All fictional, and never stored in the database.
 * Each newsroom's `openAssignments` matches the number of open samples here.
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
  /** open unless someone was invited to it or is already working on it */
  status?: 'invited' | 'assigned';
  urgent?: boolean;
  /** only on the editor desk: another freelancer's invitation or work */
  deskOnly?: boolean;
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
  {
    slug: 'school-start-times',
    organizationId: 'commonwealth',
    title: 'Later school start times, one year on',
    description:
      'Follow up on the district’s new schedule: attendance data, the effect on bus routes and what students, parents and teachers say has changed.',
    category: 'Reporting/Writing',
    contact: 'Nora Whitcomb',
    location: 'Boston, MA',
    length: '1100 words / 10 hours',
    compensation: '$600 flat',
    dueIn: 13,
  },
  {
    slug: 'bus-lane-photos',
    organizationId: 'commonwealth',
    title: 'Photograph the morning rush on the new bus lanes',
    description:
      'Eight to ten images from two corridors during the weekday peak, showing riders, drivers and street traffic. Captions with names where people agree to give them.',
    category: 'Visuals',
    contact: 'Nora Whitcomb',
    location: 'Boston, MA',
    length: '10 photos / 4 hours',
    compensation: '$350 flat',
    dueIn: 3,
    urgent: true,
  },
  {
    slug: 'well-permits',
    organizationId: 'highplains',
    title: 'Where new well permits are draining the aquifer fastest',
    description:
      'Use state permit records to find the counties with the sharpest rise in high-capacity wells, then report from one of them. Basic spreadsheet analysis is expected.',
    category: 'Reporting/Writing',
    contact: 'Teo Alvarado',
    location: 'Eastern Colorado',
    length: '2000 words / 25 hours',
    compensation: '$0.90 / word',
    dueIn: 30,
  },
  {
    slug: 'water-grant',
    organizationId: 'highplains',
    title: 'Draft a grant proposal for a year of water reporting',
    description:
      'Turn our reporting plan and budget notes into a foundation proposal, including a narrative, timeline and impact measures. Previous journalism or nonprofit grant writing is a plus.',
    category: 'Grant/Sponsorship Proposals',
    contact: 'Teo Alvarado',
    location: 'Remote (US)',
    length: '2500 words / 18 hours',
    compensation: '$1,100 flat',
    dueIn: 16,
  },
  {
    slug: 'public-defenders',
    organizationId: 'opendocket',
    title: 'Public defenders are leaving rural counties. Who is left?',
    description:
      'Report on vacancies in rural public defense and what they mean for people waiting in jail. We want caseload figures, at least one county in depth and the state’s response.',
    category: 'Reporting/Writing',
    contact: 'Janelle Brooks',
    location: 'Remote (US)',
    length: '2200 words / 28 hours',
    compensation: '$1.25 / word',
    dueIn: 33,
  },
  {
    slug: 'kitchen-immigrants',
    organizationId: 'secondhelping',
    title: 'Profile: the bakery training newly arrived cooks',
    description:
      'A warm, closely observed profile of a neighborhood bakery that hires and trains recent arrivals. Spend at least one early shift in the kitchen.',
    category: 'Reporting/Writing',
    contact: 'Marcus Lindqvist',
    location: 'Chicago, IL',
    length: '1600 words / 14 hours',
    compensation: '$0.85 / word',
    dueIn: 24,
  },
  {
    slug: 'print-recipes',
    organizationId: 'secondhelping',
    title: 'Copyedit the recipe section for the spring print issue',
    description:
      'Check twelve recipes for consistency in measures, timing and house style, and query anything a home cook could misread.',
    category: 'Editing',
    contact: 'Marcus Lindqvist',
    location: 'Remote (US)',
    length: '6000 words / 10 hours',
    compensation: '$45 / hour',
    dueIn: 2,
    status: 'assigned',
  },
  {
    slug: 'heat-markets',
    organizationId: 'equator',
    title: 'How extreme heat is reshaping open-air markets',
    description:
      'Report on how traders are changing hours, stock and storage as hot seasons lengthen. Include local health or climate researchers alongside the traders themselves.',
    category: 'Reporting/Writing',
    contact: 'Wanjiru Kamau',
    location: 'Nairobi, Kenya',
    length: '1500 words / 18 hours',
    compensation: '$0.70 / word',
    dueIn: 20,
  },
  {
    slug: 'malaria-data',
    organizationId: 'equator',
    title: 'Chart five years of malaria cases for a special report',
    description:
      'Clean the public health data we provide and produce three web-ready charts with source notes and a short methods paragraph.',
    category: 'Visuals',
    contact: 'Wanjiru Kamau',
    location: 'Remote (global)',
    length: '15 hours',
    compensation: '$600 flat',
    dueIn: 14,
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
    deskOnly: true,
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
    deskOnly: true,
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
    deskOnly: true,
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

/** The samples as task cards. Invited and in-progress ones are addressed to the freelancer looking. */
export function listSampleTasks(freelancerId: string, now: Date = new Date()): DeskAssignment[] {
  return SAMPLES.filter((sample) => !sample.deskOnly).map((sample) => {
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
