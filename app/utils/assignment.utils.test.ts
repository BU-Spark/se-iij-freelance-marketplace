import {
  assignmentToDraft,
  combineLengthAndTime,
  cleanAmount,
  createSlug,
  effectiveAssignmentStatus,
  EMPTY_ASSIGNMENT,
  formatCompensation,
  hasErrors,
  isPastDeadline,
  makeSeed,
  parseAssignmentResponseInput,
  parseInvitedUserIds,
  slugify,
  splitLengthAndTime,
  toDateTimeLocal,
  validateAssignment,
  validateCompensation,
} from './assignment.utils';

const validAssignment = {
  ...EMPTY_ASSIGNMENT,
  title: 'City council overnight vote',
  category: 'Reporting/Writing',
  slug: 'city-council-overnight',
  deadline: '2030-11-01T23:00',
};

describe('isPastDeadline', () => {
  const now = new Date('2030-01-01T12:00:00.000Z');

  it('is true only once the deadline is behind the current time', () => {
    expect(isPastDeadline(new Date('2030-01-01T11:59:59.000Z'), now)).toBe(true);
    expect(isPastDeadline(new Date('2030-01-01T12:00:00.000Z'), now)).toBe(false);
    expect(isPastDeadline(new Date('2030-01-01T12:00:01.000Z'), now)).toBe(false);
  });

  it('never closes a post without a deadline', () => {
    expect(isPastDeadline(null, now)).toBe(false);
    expect(isPastDeadline('', now)).toBe(false);
  });
});

describe('effectiveAssignmentStatus', () => {
  const now = new Date('2030-01-01T12:00:00.000Z');
  const past = new Date('2029-12-31T12:00:00.000Z');
  const future = new Date('2030-12-31T12:00:00.000Z');

  it('closes open and invited posts whose deadline has passed', () => {
    expect(effectiveAssignmentStatus('open', past, now)).toBe('closed');
    expect(effectiveAssignmentStatus('invited', past, now)).toBe('closed');
  });

  it('leaves assigned work assigned, even when overdue', () => {
    expect(effectiveAssignmentStatus('assigned', past, now)).toBe('assigned');
  });

  it('leaves posts open or invited until the deadline passes', () => {
    expect(effectiveAssignmentStatus('open', future, now)).toBe('open');
    expect(effectiveAssignmentStatus('invited', future, now)).toBe('invited');
    expect(effectiveAssignmentStatus('open', null, now)).toBe('open');
  });

  it('keeps an already-closed status closed', () => {
    expect(effectiveAssignmentStatus('closed', future, now)).toBe('closed');
  });
});

describe('validateAssignment', () => {
  it('accepts a complete assignment', () => {
    expect(validateAssignment(validAssignment)).toEqual({});
    expect(hasErrors(validateAssignment(validAssignment))).toBe(false);
  });

  it('requires a title and project type', () => {
    const errors = validateAssignment(EMPTY_ASSIGNMENT);
    expect(errors.title).toBe('Give the assignment a title.');
    expect(errors.category).toBe('Pick a project type.');
  });

  it('requires a slug', () => {
    expect(validateAssignment({ ...validAssignment, slug: '  ' }).slug).toBe('Add a slug.');
  });

  it.each(['City-Council', 'city_council', 'city--council', 'city council'])('rejects the slug %p', (slug) => {
    expect(validateAssignment({ ...validAssignment, slug }).slug).toBe(
      'Use lowercase letters, numbers, and single hyphens.'
    );
  });

  it('rejects an unparseable deadline', () => {
    expect(validateAssignment({ ...validAssignment, deadline: 'tonight' }).deadline).toBe('Enter a valid deadline.');
  });

  it('requires a deadline', () => {
    expect(validateAssignment({ ...validAssignment, deadline: '' }).deadline).toBe('Pick a deadline.');
    expect(validateAssignment({ ...validAssignment, deadline: '  ' }).deadline).toBe('Pick a deadline.');
  });

  it('rejects a new deadline that has already passed', () => {
    const now = new Date(2030, 0, 1, 12, 0);

    expect(validateAssignment({ ...validAssignment, deadline: '2030-01-01T11:00' }, { now }).deadline).toBe(
      'Choose a deadline today or later.'
    );
    expect(validateAssignment({ ...validAssignment, deadline: '2030-01-01T12:00' }, { now }).deadline).toBeUndefined();
  });

  it('lets an edit keep the deadline it was saved with, even after it has passed', () => {
    const saved = new Date(2030, 0, 1, 11, 0);

    expect(
      validateAssignment(
        { ...validAssignment, deadline: toDateTimeLocal(saved) },
        { now: new Date(2030, 0, 2), previousDeadline: saved }
      ).deadline
    ).toBeUndefined();
  });

  it('rejects a different past deadline on an edit', () => {
    expect(
      validateAssignment(
        { ...validAssignment, deadline: '2030-01-01T10:00' },
        { now: new Date(2030, 0, 2), previousDeadline: new Date(2030, 0, 1, 11, 0) }
      ).deadline
    ).toBe('Choose a deadline today or later.');
  });
});

describe('slugify', () => {
  it('lowercases and joins words with dashes', () => {
    expect(slugify('City Council Budget Vote')).toBe('city-council-budget-vote');
  });

  it('removes symbols and extra spaces', () => {
    expect(slugify('  Vote: Yes / No?!  ')).toBe('vote-yes-no');
  });

  it('removes accents', () => {
    expect(slugify('Café Owners Protest')).toBe('cafe-owners-protest');
  });

  it('keeps slugs short', () => {
    expect(slugify('a'.repeat(100)).length).toBeLessThanOrEqual(60);
  });
});

describe('makeSeed', () => {
  it('makes a short lowercase code', () => {
    expect(makeSeed()).toMatch(/^[a-z0-9]{6}$/);
  });

  it('is different each time', () => {
    expect(makeSeed()).not.toBe(makeSeed());
  });
});

describe('createSlug', () => {
  it('adds the seed to the end', () => {
    expect(createSlug('City Council Vote', 'abc123')).toBe('city-council-vote-abc123');
  });

  it('falls back when the title has no letters', () => {
    expect(createSlug('!!!', 'abc123')).toBe('assignment-abc123');
  });

  it('passes the existing slug validation', () => {
    expect(validateAssignment({ ...validAssignment, slug: createSlug('City Council Vote') }).slug).toBeUndefined();
  });
});

describe('cleanAmount', () => {
  it('keeps only digits and one dot', () => {
    expect(cleanAmount('$1,2a50')).toBe('1250');
  });

  it('allows at most 2 decimals', () => {
    expect(cleanAmount('12.345')).toBe('12.34');
  });

  it('keeps only the first dot', () => {
    expect(cleanAmount('1.2.3')).toBe('1.23');
  });
});

describe('validateCompensation', () => {
  it.each(['', '0', '0.00', '.'])('rejects %p', (value) => {
    expect(validateCompensation(value)).toBe('Enter an amount greater than $0.');
  });

  it('accepts a positive amount', () => {
    expect(validateCompensation('750')).toBeUndefined();
  });
});

describe('formatCompensation', () => {
  it('adds a dollar sign to a bare amount', () => {
    expect(formatCompensation('750')).toBe('$750');
    expect(formatCompensation('12.5')).toBe('$12.5');
  });

  it('leaves an already formatted or free-text value alone', () => {
    expect(formatCompensation('$800 hr')).toBe('$800 hr');
    expect(formatCompensation('Negotiable')).toBe('Negotiable');
  });

  it('returns an empty string for an empty value', () => {
    expect(formatCompensation('   ')).toBe('');
  });
});

describe('combineLengthAndTime', () => {
  it('adds units to bare numbers', () => {
    expect(combineLengthAndTime('800', '4')).toBe('800 words / 4 hours');
    expect(combineLengthAndTime('1', '1')).toBe('1 word / 1 hour');
  });

  it('leaves out a blank field', () => {
    expect(combineLengthAndTime('800', '')).toBe('800 words');
    expect(combineLengthAndTime('', '2.5')).toBe('2.5 hours');
    expect(combineLengthAndTime('', '')).toBe('');
  });

  it('keeps legacy free text as it was sent', () => {
    expect(combineLengthAndTime('800 words', '')).toBe('800 words');
  });
});

describe('splitLengthAndTime', () => {
  it('reads both numbers back out of the combined column', () => {
    expect(splitLengthAndTime('800 words / 4 hours')).toEqual({ length: '800', time: '4' });
    expect(splitLengthAndTime('1 word / 1.5 hours')).toEqual({ length: '1', time: '1.5' });
  });

  it('handles either half on its own', () => {
    expect(splitLengthAndTime('800 words')).toEqual({ length: '800', time: '' });
    expect(splitLengthAndTime('2 hours')).toEqual({ length: '', time: '2' });
    expect(splitLengthAndTime('')).toEqual({ length: '', time: '' });
  });

  it('leaves both fields blank for text that is not a number', () => {
    expect(splitLengthAndTime('About a page')).toEqual({ length: '', time: '' });
  });

  it('round-trips through combineLengthAndTime', () => {
    const { length, time } = splitLengthAndTime(combineLengthAndTime('1200', '3'));
    expect(combineLengthAndTime(length, time)).toBe('1200 words / 3 hours');
  });
});

describe('toDateTimeLocal', () => {
  it('formats a date for a datetime-local input in local time', () => {
    expect(toDateTimeLocal(new Date(2030, 0, 5, 9, 7))).toBe('2030-01-05T09:07');
  });

  it('returns empty for a missing date', () => {
    expect(toDateTimeLocal(null)).toBe('');
  });
});

describe('assignmentToDraft', () => {
  it('fills the form from a saved assignment', () => {
    const draft = assignmentToDraft({
      id: 'a1',
      organizationId: 'org-1',
      createdByUserId: 'user-1',
      title: 'Election night',
      description: 'Live coverage',
      category: 'Reporting/Writing',
      slug: 'election-night-abc123',
      contact: 'Sam Desk',
      location: 'Remote',
      length: '800 words / 4 hours',
      deadline: new Date(2030, 0, 1, 23, 0),
      compensation: '750',
      status: 'open',
      createdAt: new Date(2030, 0, 1),
      updatedAt: new Date(2030, 0, 1),
    });

    expect(draft).toEqual({
      title: 'Election night',
      description: 'Live coverage',
      category: 'Reporting/Writing',
      slug: 'election-night-abc123',
      contact: 'Sam Desk',
      location: 'Remote',
      length: '800',
      time: '4',
      deadline: '2030-01-01T23:00',
      compensation: '750',
    });
  });
});

describe('parseInvitedUserIds', () => {
  const id = '11111111-1111-4111-8111-111111111111';

  it('treats a missing list as an open call', () => {
    expect(parseInvitedUserIds(undefined)).toEqual([]);
    expect(parseInvitedUserIds(null)).toEqual([]);
    expect(parseInvitedUserIds([])).toEqual([]);
  });

  it('keeps unique ids and drops blanks', () => {
    expect(parseInvitedUserIds([id, ` ${id} `, ''])).toEqual([id]);
  });

  it('rejects anything that is not a list of ids', () => {
    expect(parseInvitedUserIds('abc')).toBeNull();
    expect(parseInvitedUserIds([1])).toBeNull();
    expect(parseInvitedUserIds(['not-an-id'])).toBeNull();
  });
});

describe('parseAssignmentResponseInput', () => {
  it('accepts interest with no extra fields', () => {
    expect(parseAssignmentResponseInput({ kind: 'interested' })).toEqual({ kind: 'interested' });
  });

  it('accepts a bare decline, which only hides the assignment', () => {
    expect(parseAssignmentResponseInput({ kind: 'declined' })).toEqual({ kind: 'declined' });
    // anything extra is ignored; there is no feedback to collect
    expect(parseAssignmentResponseInput({ kind: 'declined', reasons: ['Rate'], note: 'Low' })).toEqual({
      kind: 'declined',
    });
  });

  it('requires a proposal to negotiate', () => {
    expect(parseAssignmentResponseInput({ kind: 'negotiating', proposal: ' $1.30/word ' })).toEqual({
      kind: 'negotiating',
      proposal: '$1.30/word',
    });
    expect(parseAssignmentResponseInput({ kind: 'negotiating', proposal: '   ' })).toBeNull();
  });

  it('rejects an unknown or missing kind', () => {
    expect(parseAssignmentResponseInput({ kind: 'maybe' })).toBeNull();
    expect(parseAssignmentResponseInput({})).toBeNull();
  });
});
