import { clerkMessage, firstClerkError } from './clerk.utils';

describe('firstClerkError', () => {
  it('returns the first Clerk error, code included', () => {
    expect(firstClerkError({ errors: [{ code: 'form_code_incorrect', message: 'Nope' }] })).toEqual({
      code: 'form_code_incorrect',
      message: 'Nope',
    });
  });

  it('returns undefined when the value is not a Clerk rejection', () => {
    expect(firstClerkError(undefined)).toBeUndefined();
    expect(firstClerkError(null)).toBeUndefined();
    expect(firstClerkError('boom')).toBeUndefined();
    expect(firstClerkError(new Error('boom'))).toBeUndefined();
    expect(firstClerkError({ errors: [] })).toBeUndefined();
  });
});

describe('clerkMessage', () => {
  it('prefers the long message', () => {
    expect(clerkMessage({ errors: [{ longMessage: 'Too many requests.', message: 'Short.' }] }, 'fallback')).toBe(
      'Too many requests.'
    );
  });

  it('falls back to the short message', () => {
    expect(clerkMessage({ errors: [{ message: 'Short.' }] }, 'fallback')).toBe('Short.');
  });

  it('uses a plain Error message', () => {
    expect(clerkMessage(new Error('Network down.'), 'fallback')).toBe('Network down.');
  });

  it('uses the fallback when there is nothing better', () => {
    expect(clerkMessage(undefined, 'fallback')).toBe('fallback');
    expect(clerkMessage({ errors: [{}] }, 'fallback')).toBe('fallback');
    expect(clerkMessage('nope', 'fallback')).toBe('fallback');
    expect(clerkMessage(new Error(''), 'fallback')).toBe('fallback');
  });
});
