import { render, screen, within } from '@testing-library/react';
import { countOpenAppeals } from '../../lib/appeals';
import { countFlagsByStatus } from '../../lib/flags';
import { countAccountsByStatus } from '../../lib/accounts';
import AdminOverviewPage from './page';

jest.mock('../../lib/appeals', () => ({ countOpenAppeals: jest.fn() }));
jest.mock('../../lib/flags', () => ({ countFlagsByStatus: jest.fn() }));
jest.mock('../../lib/accounts', () => ({ countAccountsByStatus: jest.fn() }));

const appealsMock = countOpenAppeals as jest.Mock;
const flagsMock = countFlagsByStatus as jest.Mock;
const accountsMock = countAccountsByStatus as jest.Mock;
const consoleMock = jest.spyOn(console, 'error').mockImplementation(() => {});

/** The overview is a server component, so it is awaited before the tree is rendered */
const renderOverview = async () => render(await AdminOverviewPage());
const cards = () => screen.getAllByRole('listitem');

beforeEach(() => {
  jest.clearAllMocks();
  appealsMock.mockResolvedValue(2);
  flagsMock.mockResolvedValue({ open: 3, reviewing: 1, resolved: 5, dismissed: 0 });
  accountsMock.mockResolvedValue({ active: 40, suspended: 2 });
});

describe('AdminOverviewPage', () => {
  it('shows what is waiting, with a way into each queue', async () => {
    await renderOverview();

    expect(cards()).toHaveLength(3);

    const [appeals, flags, suspended] = cards();
    expect(within(appeals).getByText('Appeals waiting')).toBeInTheDocument();
    expect(within(appeals).getByText('2')).toBeInTheDocument();
    expect(within(appeals).getByRole('link', { name: /review appeals/i })).toHaveAttribute('href', '/admin/inbox');

    // open plus in review: what still needs looking at, not the settled ones
    expect(within(flags).getByText('4')).toBeInTheDocument();
    expect(within(flags).getByRole('link', { name: /review flags/i })).toHaveAttribute('href', '/admin/inbox');

    expect(within(suspended).getByText('2')).toBeInTheDocument();
  });

  it('keeps the numbers it could load when one count fails', async () => {
    flagsMock.mockRejectedValue(new Error('db down'));

    await renderOverview();

    const [appeals, flags] = cards();
    expect(within(appeals).getByText('2')).toBeInTheDocument();
    expect(within(flags).getByText('—')).toBeInTheDocument();
    expect(within(flags).getByText(/couldn’t load this/i)).toBeInTheDocument();
    expect(within(flags).queryByRole('link')).not.toBeInTheDocument();
    expect(consoleMock).toHaveBeenCalled();
  });
});
