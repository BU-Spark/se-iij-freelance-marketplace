/** Types for the editor dashboard (the "Dispatch" desk) */

export type AvailabilityStatus = 'available' | 'busy' | 'off';

/**
 * A saved favorite's optional notification: pending until the freelancer answers, then accepted or
 * declined. The answer is informational only; the row itself is what puts someone on the roster.
 */
export type RosterInviteStatus = 'pending' | 'accepted' | 'declined';

/**
 * open = posted, invited = waiting on a freelancer (shown as "pending"), assigned = taken,
 * closed = the deadline passed before anyone took it. "closed" is worked out from the deadline
 * on every read (see `effectiveAssignmentStatus`), so the row itself stays open or invited.
 */
export type AssignmentStatus = 'open' | 'invited' | 'assigned' | 'closed';

export type DeskFilter = 'all' | AssignmentStatus;

export type RosterView = 'day' | 'week' | 'month';

export type ViewerRole = 'editor' | 'freelancer';

export type RateUnit = 'word' | 'hour' | 'flat';
/** Where a pitch is in the editor's review */
export type PitchStatus = 'new' | 'reviewed' | 'negotiating' | 'accepted' | 'declined';

export type PitchFeedback = {
  decision: 'accepted' | 'rejected' | 'revision_requested';
  comments: string;
  strengths: string;
  improvements: string;
};

/** The tabs above the inbox: every status, plus "all" */
export type PitchFilter = 'all' | PitchStatus;

/** A block of free time in 24h clock hours, e.g. { start: 14, end: 18 } is 2 PM to 6 PM */
export type HourWindow = { start: number; end: number };

export type RosterMember = {
  id: string;
  name: string;
  /** the headline beat shown under the name */
  specialty: string;
  /** every beat they cover, so the roster can filter on more than the headline */
  beats?: string[];
  city: string;
  /** ISO timestamp of when the editor saved them; only set on an editor's own roster */
  invitedAt?: string;
  /** where the optional notification stands; only set when this member was notified */
  inviteStatus?: RosterInviteStatus;
  /** true when the editor chose to tell the freelancer they were saved */
  notified?: boolean;
  /** email address for someone invited before they had an account; absent on real accounts */
  email?: string;
  /** true when this card is an email-only invitation rather than an account */
  pendingEmail?: boolean;
  status: AvailabilityStatus;
  openHours: HourWindow[];
  note: string;
  weekDays: boolean[];
  monthDays: boolean[];
  /** the dates behind `monthDays`, today first; absent on hand-built samples */
  monthDayDates?: string[];
};

export type Rate = {
  amount: number;
  unit: RateUnit;
  estimate: number;
};

export type DeskAssignment = {
  id: string;
  title: string;
  category: string;
  /** specific format, e.g. "Fact-check"; assignments posted to the database store only a category */
  type?: string;
  urgent?: boolean;
  status: AssignmentStatus;
  /** desk is optional because database posts only store a free-text contact name */
  contact: { name: string; desk?: string };
  deadline: Date | null;
  location: string;
  length: string;
  /** structured pay from the sample desk data */
  rate?: Rate;
  /** raw pay text from the database, shown when there is no structured rate */
  compensation?: string;
  /** the organization that posted it; absent on the sample desk data */
  organizationId?: string | null;
  /** the newsroom's name, when the post came from a saved organization page */
  organizationName?: string;
  /** the editor who posted it; only the organization view shows it, since the desk is your own posts */
  createdByName?: string;
  interestedIds: string[];
  invitedIds?: string[];
  /** expanded view of the assignment; only assignments saved in the database have one */
  href?: string;
  assignedToId?: string;
  /** when the editor last changed the post; a decline before this no longer hides it */
  updatedAt?: Date;
};

/** Where a pitch is in the editor's review */

/** A story idea a freelancer sends to the editor */
export type Pitch = {
  id: string;
  /** short-name used as the title, e.g. "shadow-budget-city-hall" */
  slug: string;
  category: string;
  /** extra labels shown as grey tags, e.g. ["City Hall", "Investigative feature"] */
  tags: string[];
  freelancer: { id: string; name: string };
  submittedAt: Date;
  status: PitchStatus;
  summary: string;
  location: string;
  length: string;
  deadline: string;
  rate: string;
  /** the full pitch: angle, reporting plan and sources */
  description: string;
};
