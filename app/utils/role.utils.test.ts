import { ROLE_LABEL, roleSummary } from './role.utils';

describe('ROLE_LABEL', () => {
  it('capitalises each role', () => {
    expect(ROLE_LABEL).toEqual({ editor: 'Editor', freelancer: 'Freelancer' });
  });
});

describe('roleSummary', () => {
  it('names a single role, whatever the order', () => {
    expect(roleSummary(['freelancer'])).toBe('Freelancer');
    expect(roleSummary(['editor'])).toBe('Editor');
    expect(roleSummary(['editor'], ['editor', 'freelancer'])).toBe('Editor');
  });

  it('names both roles freelancer first by default', () => {
    expect(roleSummary(['editor', 'freelancer'])).toBe('Freelancer and Editor');
  });

  it('names both roles in the order given', () => {
    expect(roleSummary(['freelancer', 'editor'], ['editor', 'freelancer'])).toBe('Editor and Freelancer');
  });

  it('says nothing when there is no role', () => {
    expect(roleSummary([])).toBe('');
  });
});
