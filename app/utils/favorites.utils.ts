import type { RosterMember } from '../types/dashboard.types';

/** Where a favorite stands: saved privately, or notified and then answered */
export type NotifyState = 'none' | 'notified' | 'accepted' | 'declined';

/** Someone not notified has no label: the Notify button already says so */
export const NOTIFY_LABEL: Record<Exclude<NotifyState, 'none'>, string> = {
  notified: 'Notified',
  accepted: 'Accepted',
  declined: 'Declined',
};

/** A silent save also stores a status, so only a notified favorite counts as notified */
export function notifyState(member: RosterMember): NotifyState {
  if (!member.notified) return 'none';
  if (member.inviteStatus === 'accepted' || member.inviteStatus === 'declined') return member.inviteStatus;
  return 'notified';
}

/** The API sends a first notification, and re-opens a declined one */
export function canNotify(member: RosterMember): boolean {
  const state = notifyState(member);
  return state === 'none' || state === 'declined';
}
