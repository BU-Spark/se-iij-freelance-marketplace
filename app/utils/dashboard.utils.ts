import type {
  AssignmentStatus,
  DeskAssignment,
  DeskFilter,
  HourWindow,
  Rate,
  RosterMember,
} from '../types/dashboard.types';
import type { Assignment } from '../types/assignments.types';
import { organizationName } from './organization.utils';
import { RELEVANCE_WEIGHTS, rankBy, type RelevanceField } from './relevance.utils';
import { conditionsMatch, type FilterCondition, type FilterMatch } from './filter.utils';
/** The availability bar shows six 2-hour slots: 8a, 10a, 12p, 2p, 4p, 6p */
export const SLOT_STARTS = [8, 10, 12, 14, 16, 18];

const SLOT_LENGTH = 2;

/** One boolean per slot: true when any free window overlaps that slot */
export function hourSlots(openHours: HourWindow[]): boolean[] {
  return SLOT_STARTS.map((slot) => openHours.some((w) => w.start < slot + SLOT_LENGTH && w.end > slot));
}

/** "8a", "12p", "6p" */
export function slotLabel(hour: number): string {
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}${hour < 12 ? 'a' : 'p'}`;
}

/** "Marcus Thorne" -> "MT" */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

const money = (n: number) =>
  n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
  });

const UNIT_LABEL: Record<Rate['unit'], string> = { word: ' / word', hour: ' / hr', flat: ' flat' };

/** "$1.10 / word (≈ $1,100 est.)" — flat rates skip the estimate since it's the same number */
export function formatRate(rate: Rate): string {
  const base = `${money(rate.amount)}${UNIT_LABEL[rate.unit]}`;
  return rate.unit === 'flat' ? base : `${base} (≈ ${money(rate.estimate)} est.)`;
}

/** "Tuesday, June 3" */
export function formatDeskDate(date: Date): string {
  return date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const DAY_MS = 24 * 60 * 60 * 1000;

/** "Tonight, 11:00 PM", "Tomorrow, 10:00 AM", "Thu, 5:00 PM" or "Jun 20, 5:00 PM" */
export function formatDeadline(deadline: Date, now: Date = new Date()): string {
  const time = deadline.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const days = Math.round((startOfDay(deadline) - startOfDay(now)) / DAY_MS);

  if (days === 0) return `${deadline.getHours() >= 17 ? 'Tonight' : 'Today'}, ${time}`;
  if (days === 1) return `Tomorrow, ${time}`;
  if (days > 1 && days < 7) return `${deadline.toLocaleDateString('en-US', { weekday: 'short' })}, ${time}`;
  return `${deadline.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${time}`;
}

export function countByStatus(assignments: DeskAssignment[]): Record<AssignmentStatus, number> {
  const counts: Record<AssignmentStatus, number> = { open: 0, invited: 0, assigned: 0, closed: 0 };
  assignments.forEach((a) => counts[a.status]++);
  return counts;
}

/**
 * Adapts an assignment posted to the database to the desk card shape.
 * Invites, interest and a structured rate only exist in the sample desk data,
 * so those fields are left empty and the raw compensation text is shown instead.
 */
export function toDeskAssignment(a: Assignment): DeskAssignment {
  return {
    id: a.id,
    title: a.title,
    category: a.category,
    status: a.status,
    contact: { name: a.contact },
    deadline: a.deadline,
    location: a.location,
    length: a.length,
    compensation: a.compensation,
    organizationId: a.organizationId,
    organizationName: a.organizationName,
    createdByName: a.createdByName,
    interestedIds: [],
    invitedIds: a.invitedUserIds,
    assignedToId: a.assignedToUserId ?? undefined,
    updatedAt: a.updatedAt,
    href: assignmentDrawerHref('/dashboard', a.id),
  };
}

/** Everyone on the roster who isn't marked off */
export function countOnRoster(roster: RosterMember[]): number {
  return roster.filter((m) => m.status !== 'off').length;
}
/** The assignments that belong under a tab: "all" keeps everything */
export function filterAssignments(assignments: DeskAssignment[], filter: DeskFilter): DeskAssignment[] {
  return filter === 'all' ? assignments : assignments.filter((a) => a.status === filter);
}

/**
 * Relevance, descending: newest first, or the closest match first once someone searches. Ascending is
 * the same list the other way round. Deadline, ascending: due soonest first; descending: due latest
 * first. An assignment with no deadline goes last under both Deadline sorts.
 */
export type AssignmentSort = 'relevance-desc' | 'relevance-asc' | 'deadline-asc' | 'deadline-desc';
export const DEFAULT_ASSIGNMENT_SORT: AssignmentSort = 'relevance-desc';
export const ASSIGNMENT_SORTS: { value: AssignmentSort; label: string }[] = [
  { value: 'relevance-desc', label: 'Relevance (descending)' },
  { value: 'relevance-asc', label: 'Relevance (ascending)' },
  { value: 'deadline-asc', label: 'Deadline (ascending)' },
  { value: 'deadline-desc', label: 'Deadline (descending)' },
];

/** The fields the assignment filter builder offers, on the editor desk and the freelancer feed */
export type AssignmentFilterField = 'category' | 'location';

/** Due soonest first; an assignment with no deadline goes last */
export const byDeadline = (a: DeskAssignment, b: DeskAssignment) =>
  (a.deadline?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.deadline?.getTime() ?? Number.MAX_SAFE_INTEGER);

/** Due latest first; an assignment with no deadline still goes last */
export const byDeadlineLatest = (a: DeskAssignment, b: DeskAssignment) =>
  (b.deadline?.getTime() ?? Number.MIN_SAFE_INTEGER) - (a.deadline?.getTime() ?? Number.MIN_SAFE_INTEGER);

export type AssignmentSearch = {
  query: string;
  conditions: FilterCondition<AssignmentFilterField>[];
  match: FilterMatch;
  sort: AssignmentSort;
};

/**
 * The search panel's keyword, category/location conditions and sort, shared by the editor desk and
 * the freelancer feed. Under Relevance, `relevanceTieBreak` orders ties, and the whole list before
 * anything is typed; without one the list keeps its own order until someone searches.
 */
export function searchAssignments(
  assignments: DeskAssignment[],
  { query, conditions, match, sort }: AssignmentSearch,
  relevanceTieBreak?: (a: DeskAssignment, b: DeskAssignment) => number
): DeskAssignment[] {
  const normalized = query.trim().toLowerCase();
  const matching = assignments.filter(
    (a) =>
      conditionsMatch(conditions, match, (condition) =>
        condition.field === 'category' ? a.category === condition.value : a.location === condition.value
      ) &&
      [a.title, a.category, a.type, a.location, a.contact.name, a.contact.desk].some((value) =>
        value?.toLowerCase().includes(normalized)
      )
  );

  // Deadline ignores the search for ordering, so the chosen end of the calendar stays first while you narrow the list
  if (sort === 'deadline-asc') return [...matching].sort(byDeadline);
  if (sort === 'deadline-desc') return [...matching].sort(byDeadlineLatest);

  const ranked = rankBy(matching, normalized, assignmentRelevanceFields, relevanceTieBreak);
  return sort === 'relevance-asc' ? [...ranked].reverse() : ranked;
}

/**
 * Every word in the query must appear somewhere in the text, in any order — so "marcus london"
 * finds Marcus in London. An empty query matches everything.
 */
export function matchesQuery(query: string, ...parts: (string | undefined)[]): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;

  const haystack = parts.filter(Boolean).join(' ').toLowerCase();
  return words.every((word) => haystack.includes(word));
}

/** Where a search can find a roster member, strongest match first */
export function memberRelevanceFields(member: RosterMember): RelevanceField[] {
  // the headline beat is scored as the specialty, so it is dropped from the list to avoid counting twice
  const otherBeats = (member.beats ?? []).filter((beat) => beat !== member.specialty);

  return [
    { text: member.name, weight: RELEVANCE_WEIGHTS.name },
    { text: member.email ?? '', weight: RELEVANCE_WEIGHTS.name },
    { text: member.specialty, weight: RELEVANCE_WEIGHTS.beat },
    { values: otherBeats, weight: RELEVANCE_WEIGHTS.tag },
    { text: member.city, weight: RELEVANCE_WEIGHTS.location },
  ];
}

/** Where a search can find an assignment that is already loaded */
export function assignmentRelevanceFields(assignment: DeskAssignment): RelevanceField[] {
  return [
    { text: assignment.title, weight: RELEVANCE_WEIGHTS.title },
    { text: assignment.category, weight: RELEVANCE_WEIGHTS.category },
    { text: assignment.type, weight: RELEVANCE_WEIGHTS.type },
    { text: assignment.contact.name, weight: RELEVANCE_WEIGHTS.contact },
    { text: assignment.contact.desk, weight: RELEVANCE_WEIGHTS.type },
    { text: organizationName(assignment.organizationId), weight: RELEVANCE_WEIGHTS.organization },
    { text: assignment.location, weight: RELEVANCE_WEIGHTS.location },
  ];
}

/** The same search fields for a posted assignment, as the freelancer directory lists it */
export function postedAssignmentRelevanceFields(assignment: Assignment): RelevanceField[] {
  return [
    { text: assignment.title, weight: RELEVANCE_WEIGHTS.title },
    { text: assignment.category, weight: RELEVANCE_WEIGHTS.category },
    { text: assignment.contact, weight: RELEVANCE_WEIGHTS.contact },
    { text: organizationName(assignment.organizationId), weight: RELEVANCE_WEIGHTS.organization },
    { text: assignment.location, weight: RELEVANCE_WEIGHTS.location },
    { text: assignment.description, weight: RELEVANCE_WEIGHTS.description },
  ];
}

/** One person in the Review candidates list */
export type Candidate = {
  member: RosterMember;
  /** true = said they're interested; false = invited but hasn't answered yet */
  interested: boolean;
};

/** Everyone invited to or interested in an assignment, interested people first */
export function candidatesFor(assignment: DeskAssignment, roster: RosterMember[]): Candidate[] {
  // join both id lists; Set removes people who are in both
  const ids = Array.from(new Set([...assignment.interestedIds, ...(assignment.invitedIds ?? [])]));

  return (
    ids
      // turn each id into the full roster person (skip ids that aren't on the roster)
      .map((id) => roster.find((m) => m.id === id))
      .filter((m): m is RosterMember => m !== undefined)
      .map((member) => ({ member, interested: assignment.interestedIds.includes(member.id) }))
      // interested (true) before waiting (false)
      .sort((a, b) => Number(b.interested) - Number(a.interested))
  );
}
/** "just now", "15m ago", "3h ago", "2d ago", or "Jun 3" for anything older than a week */
export function timeAgo(date: Date, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Opens the assignment drawer on a page, e.g. /dashboard?assignment=<id> */
export function assignmentDrawerHref(basePath: string, id: string): string {
  return `${basePath}?assignment=${encodeURIComponent(id)}`;
}
