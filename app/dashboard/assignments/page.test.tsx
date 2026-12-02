import { redirect } from 'next/navigation';
import AssignmentsPage from './page';

jest.mock('next/navigation', () => ({
  redirect: jest.fn(() => {
    throw new Error('NEXT_REDIRECT');
  }),
}));

const visit = (searchParams: Record<string, string> = {}) =>
  AssignmentsPage({ searchParams: Promise.resolve(searchParams) });

describe('Old assignments list URL', () => {
  beforeEach(() => jest.clearAllMocks());

  it('sends people to the freelancer dashboard', async () => {
    await expect(visit()).rejects.toThrow('NEXT_REDIRECT');
    expect(redirect).toHaveBeenCalledWith('/dashboard/freelancer');
  });

  it('keeps an open assignment drawer open', async () => {
    await expect(visit({ assignment: 'assignment-1' })).rejects.toThrow('NEXT_REDIRECT');
    expect(redirect).toHaveBeenCalledWith('/dashboard/freelancer?assignment=assignment-1');
  });
});
