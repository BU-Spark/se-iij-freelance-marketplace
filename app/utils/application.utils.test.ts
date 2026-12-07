import { applicationReviewHref, applicationReviewId, parseApplicationReviewId } from './application.utils';

const ASSIGNMENT = '11111111-2222-4333-8444-555555555555';
const FREELANCER = '66666666-7777-4888-8999-000000000000';

describe('application review ids', () => {
  it('combines the assignment and freelancer ids', () => {
    expect(applicationReviewId(ASSIGNMENT, FREELANCER)).toBe(`${ASSIGNMENT}:${FREELANCER}`);
  });

  it('splits a review id back into its parts', () => {
    expect(parseApplicationReviewId(`${ASSIGNMENT}:${FREELANCER}`)).toEqual({
      assignmentId: ASSIGNMENT,
      freelancerId: FREELANCER,
    });
  });

  it.each(['', ASSIGNMENT, `${ASSIGNMENT}:`, `:${FREELANCER}`, `${ASSIGNMENT}:${FREELANCER}:extra`])(
    'refuses %p',
    (value) => {
      expect(parseApplicationReviewId(value)).toBeNull();
    }
  );

  it('percent-encodes the Pitches deep link', () => {
    expect(applicationReviewHref(ASSIGNMENT, FREELANCER)).toBe(
      `/dashboard/pitches?application=${encodeURIComponent(`${ASSIGNMENT}:${FREELANCER}`)}`
    );
  });
});
