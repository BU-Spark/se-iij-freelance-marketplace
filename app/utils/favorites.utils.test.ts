import { canNotify, notifyState } from './favorites.utils';
import type { RosterMember } from '../types/dashboard.types';

const member = (overrides: Partial<RosterMember> = {}) => ({ id: 'user-1', ...overrides }) as RosterMember;

describe('notifyState', () => {
  it('treats a silent save as not notified, whatever its stored status', () => {
    expect(notifyState(member({ inviteStatus: 'accepted', notified: false }))).toBe('none');
    expect(notifyState(member())).toBe('none');
  });

  it('follows the answer once the freelancer has been told', () => {
    expect(notifyState(member({ inviteStatus: 'pending', notified: true }))).toBe('notified');
    expect(notifyState(member({ inviteStatus: 'accepted', notified: true }))).toBe('accepted');
    expect(notifyState(member({ inviteStatus: 'declined', notified: true }))).toBe('declined');
  });
});

describe('canNotify', () => {
  it('allows a first notification and another after a decline', () => {
    expect(canNotify(member())).toBe(true);
    expect(canNotify(member({ inviteStatus: 'declined', notified: true }))).toBe(true);
  });

  it('does not ask again while waiting or after a yes', () => {
    expect(canNotify(member({ inviteStatus: 'pending', notified: true }))).toBe(false);
    expect(canNotify(member({ inviteStatus: 'accepted', notified: true }))).toBe(false);
  });

  it('allows notifying an email invitation that has not been sent yet', () => {
    expect(canNotify(member({ pendingEmail: true, email: 'jo@newsroom.example' }))).toBe(true);
  });
});
