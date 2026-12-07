import type { AssignmentResponse } from '../../types/assignments.types';
import type { DeskAssignment } from '../../types/dashboard.types';
import { assignmentDrawerHref } from '../../utils/dashboard.utils';
import { assignmentPay } from '../../utils/assignment.utils';

export type FeedFilter = 'all' | 'open' | 'invited' | 'in-progress' | 'hidden';
export const FILTERS: { value: FeedFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'invited', label: 'Invited' },
  { value: 'in-progress', label: 'In progress' },
  { value: 'hidden', label: 'Hidden' },
];

export function taskStatus(task: DeskAssignment, freelancerId: string): 'open' | 'invited' | 'in-progress' {
  if (task.assignedToId === freelancerId && task.status === 'assigned') return 'in-progress';
  if (task.invitedIds?.includes(freelancerId) && task.status !== 'assigned') return 'invited';
  return 'open';
}

/** The label for a task's status as this freelancer sees it: Open, Invited or In progress */
export const taskStatusLabel = (task: DeskAssignment, freelancerId: string) =>
  FILTERS.find((item) => item.value === taskStatus(task, freelancerId))!.label;

/**
 * Declining hides an invited assignment from the freelancer's feed. If the editor changes the post
 * after the answer, the decline no longer counts and the assignment shows up again.
 */
export function isHiddenAssignment(task: DeskAssignment, freelancerId: string, response?: AssignmentResponse): boolean {
  if (response?.kind !== 'declined') return false;
  if (taskStatus(task, freelancerId) !== 'invited') return false;
  if (!task.updatedAt) return true;
  return new Date(response.at).getTime() >= task.updatedAt.getTime();
}

/** Only open work can be read in full; invitations and assigned work stay summary-only for now */
export const taskHref = (task: DeskAssignment) =>
  task.status === 'open' ? assignmentDrawerHref('/dashboard/freelancer', task.id) : undefined;

/** The pay line on a card or table row: the structured rate if there is one, else the editor's own words */
export const taskCompensation = assignmentPay;

export type DeadlineState = 'overdue' | 'due-today' | 'due-soon';

export const DEADLINE_LABEL: Record<DeadlineState, string> = {
  overdue: 'Overdue',
  'due-today': 'Due today',
  'due-soon': 'Due soon',
};

/** Days of warning before a deadline counts as close */
export const DUE_SOON_DAYS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** How close assigned work is to its deadline; null when there is none or it is still far off */
export function deadlineState(deadline: Date | null | undefined, now: Date = new Date()): DeadlineState | null {
  if (!deadline) return null;
  if (deadline.getTime() < now.getTime()) return 'overdue';
  const days = Math.round((startOfDay(deadline) - startOfDay(now)) / DAY_MS);
  if (days === 0) return 'due-today';
  return days <= DUE_SOON_DAYS ? 'due-soon' : null;
}
