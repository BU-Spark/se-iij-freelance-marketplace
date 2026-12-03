import {
  pitchSlug,
  pitchInviteEmails,
  validatePitch,
  EMPTY_PITCH,
  parsePitchCompensation,
  revisionDraft,
} from './pitchForm.utils';
import type { Pitch } from '../../types/dashboard.types';
it('normalizes slugs and deduplicates invite emails', () => {
  expect(pitchSlug(' Café: Budget! ')).toBe('cafe-budget');
  expect(pitchInviteEmails('a@example.com,A@example.com')).toEqual(['a@example.com']);
});
it('rejects invalid compensation and invite addresses', () => {
  const errors = validatePitch(
    { ...EMPTY_PITCH, compensation: { amount: '-1', currency: 'USD', unit: 'flat' }, inviteEmails: 'invalid' },
    '2030-01-01'
  );
  expect(errors.compensation).toBeTruthy();
  expect(errors.inviteEmails).toBeTruthy();
});
it('reads back stored compensation and starts blank on anything else', () => {
  expect(parsePitchCompensation('GBP 0.75 / word')).toEqual({ amount: '0.75', currency: 'GBP', unit: 'word' });
  expect(parsePitchCompensation('negotiable')).toEqual(EMPTY_PITCH.compensation);
});
it('fills a revision with the sent pitch under a revised title', () => {
  const pitch = {
    slug: 'city-budget-investigation',
    category: 'Politics',
    summary: 'Follow the money',
    description: 'Records and interviews.',
    location: 'Remote',
    length: '1200 words',
    deadline: '2099-12-01',
    rate: 'USD 500 / flat',
  } as Pitch;
  expect(revisionDraft(pitch, 'editor@example.com')).toEqual({
    ...EMPTY_PITCH,
    title: 'City budget investigation (revised)',
    editorEmail: 'editor@example.com',
    category: 'Politics',
    summary: 'Follow the money',
    description: 'Records and interviews.',
    location: 'Remote',
    length: '1200 words',
    deadline: '2099-12-01',
    compensation: { amount: '500', currency: 'USD', unit: 'flat' },
  });
});
