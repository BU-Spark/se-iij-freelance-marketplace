import { SAMPLE_ASSIGNMENTS } from '../../../test/fixtures/assignments';
import { deadlineState, isHiddenAssignment } from './freelancer.utils';

describe('deadlineState', () => {
  const now = new Date(2030, 5, 10, 9, 0);

  it('has nothing to say without a deadline or when it is far off', () => {
    expect(deadlineState(null, now)).toBeNull();
    expect(deadlineState(new Date(2030, 5, 20, 17, 0), now)).toBeNull();
  });

  it('flags work due later today', () => {
    expect(deadlineState(new Date(2030, 5, 10, 17, 0), now)).toBe('due-today');
  });

  it('flags work due within three days', () => {
    expect(deadlineState(new Date(2030, 5, 11, 9, 0), now)).toBe('due-soon');
    expect(deadlineState(new Date(2030, 5, 13, 23, 0), now)).toBe('due-soon');
    expect(deadlineState(new Date(2030, 5, 14, 9, 0), now)).toBeNull();
  });

  it('calls a passed deadline overdue, even earlier the same day', () => {
    expect(deadlineState(new Date(2030, 5, 10, 8, 0), now)).toBe('overdue');
    expect(deadlineState(new Date(2030, 5, 1), now)).toBe('overdue');
  });
});

describe('isHiddenAssignment', () => {
  const invited = { ...SAMPLE_ASSIGNMENTS[2], invitedIds: ['me'] };
  const decline = { kind: 'declined' as const, at: '2026-01-02T00:00:00.000Z' };

  it('hides only a decline on an invitation for this freelancer', () => {
    expect(isHiddenAssignment(invited, 'me', decline)).toBe(true);
    // an open call nobody invited them to can be ignored, not declined
    expect(isHiddenAssignment({ ...invited, invitedIds: [] }, 'me', decline)).toBe(false);
    // some other answer does not hide anything
    expect(isHiddenAssignment(invited, 'me', { kind: 'negotiating', proposal: '', at: decline.at })).toBe(false);
    // an invitation for someone else is not this freelancer's to hide
    expect(isHiddenAssignment(invited, 'someone-else', decline)).toBe(false);
  });

  it('stops hiding once the editor changes the post after the decline', () => {
    const edited = { ...invited, updatedAt: new Date('2026-02-01T00:00:00.000Z') };

    expect(isHiddenAssignment(edited, 'me', decline)).toBe(false);
    expect(isHiddenAssignment(edited, 'me', { kind: 'declined', at: '2026-03-01T00:00:00.000Z' })).toBe(true);
  });
});
