import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRouter } from 'next/navigation';
import { ToastProvider } from '../../components/Toast/ToastProvider';
import type { AccountStatus, AdminAccount } from '../../types/admin.types';
import type { AccountFilters } from '../../utils/admin.utils';
import AccountList from './AccountList';

jest.mock('next/navigation', () => ({ useRouter: jest.fn() }));

const useRouterMock = useRouter as unknown as jest.Mock;
const replaceMock = jest.fn();
const refreshMock = jest.fn();

const account: AdminAccount = {
  id: 'a1',
  name: 'Amara Okafor',
  email: 'amara@example.com',
  roles: ['freelancer'],
  status: 'active',
  joinedAt: '2026-09-14T10:00:00Z',
};

const accounts: AdminAccount[] = [
  account,
  { ...account, id: 'a2', name: 'Tomás Reyes', email: 'tomas@example.com', roles: ['editor'] },
  { ...account, id: 'a3', name: 'Jordan Lee', status: 'suspended', suspensionReason: 'Copied portfolio' },
];

const filter = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });

const filters: AccountFilters = { query: '', status: 'active' };

const renderList = (overrides: Partial<AccountFilters> = {}, list: AdminAccount[] = accounts) =>
  render(
    <ToastProvider>
      <AccountList
        accounts={list}
        total={list.length}
        counts={{ active: 2, suspended: 1 }}
        filters={{ ...filters, ...overrides }}
      />
    </ToastProvider>
  );

const originalFetch = global.fetch;
const fetchMock = jest.fn();

// jsdom's location is read-only; viewing as someone ends with a full navigation
const assignMock = jest.fn();
const originalLocation = window.location;

beforeAll(() => {
  Object.defineProperty(window, 'location', { configurable: true, value: { assign: assignMock } });
});

afterAll(() => {
  Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
});

/** Answer the admin API the way the real route does, echoing the requested status back */
const answerWithStatus = () =>
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    const account = accounts.find((a) => url === `/api/admin/accounts/${a.id}`)!;
    const { status, reason } = JSON.parse(String(init?.body)) as { status: AccountStatus; reason?: string };

    return {
      ok: true,
      json: async () => ({
        account: { ...account, status, suspensionReason: status === 'suspended' ? reason : undefined },
      }),
    } as unknown as Response;
  });

beforeEach(() => {
  jest.clearAllMocks();
  useRouterMock.mockReturnValue({ replace: replaceMock, refresh: refreshMock });
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = originalFetch;
});

describe('AccountList', () => {
  it('opens on active accounts with a count per status', () => {
    renderList();

    expect(filter('Active')).toHaveAttribute('aria-pressed', 'true');
    expect(within(filter('Active')).getByText('2')).toBeInTheDocument();
    expect(within(filter('Suspended')).getByText('1')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Freelancer · amara@example.com');
  });

  it('finds people by asking the server, not by filtering what it was handed', async () => {
    renderList();

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search accounts' }), 'Tomas');

    // the box waits for the typing to settle, then puts the search in the URL
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith('/admin/accounts?q=Tomas', { scroll: false }));
  });

  it('narrows by status and role through the URL', async () => {
    renderList();

    await userEvent.click(filter('Suspended'));
    expect(replaceMock).toHaveBeenCalledWith('/admin/accounts?status=suspended', { scroll: false });

    await userEvent.click(screen.getByRole('button', { name: 'Editors' }));
    expect(replaceMock).toHaveBeenCalledWith('/admin/accounts?role=editor', { scroll: false });
  });

  it('needs a reason to suspend, then drops the row out of the active tab', async () => {
    answerWithStatus();
    renderList();
    const actions = screen.getByRole('group', { name: 'Actions for Amara Okafor' });

    await userEvent.click(within(actions).getByRole('button', { name: 'Suspend' }));
    expect(screen.getByRole('button', { name: 'Suspend account' })).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Why are you suspending Amara Okafor?'), 'Spam pitches');
    await userEvent.click(screen.getByRole('button', { name: 'Suspend account' }));

    expect(await screen.findByText(/Amara Okafor is suspended/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/admin/accounts/a1', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'suspended', reason: 'Spam pitches' }),
    });

    // she no longer belongs to the tab she was suspended from, and the counts are asked for again
    await waitFor(() => expect(screen.queryByText('Amara Okafor')).not.toBeInTheDocument());
    expect(refreshMock).toHaveBeenCalled();
  });

  it('reactivates someone from the suspended tab', async () => {
    answerWithStatus();
    renderList({ status: 'suspended' }, [accounts[2]]);

    await userEvent.click(
      within(screen.getByRole('group', { name: 'Actions for Jordan Lee' })).getByRole('button', {
        name: 'Reactivate',
      })
    );

    expect(await screen.findByText('Jordan Lee is active again.')).toBeInTheDocument();
    expect(refreshMock).toHaveBeenCalled();
  });

  it('keeps the account active and shows why when the server refuses', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'You cannot suspend your own account.' }),
    } as unknown as Response);
    renderList();

    const actions = screen.getByRole('group', { name: 'Actions for Amara Okafor' });
    await userEvent.click(within(actions).getByRole('button', { name: 'Suspend' }));
    await userEvent.type(screen.getByLabelText('Why are you suspending Amara Okafor?'), 'Testing');
    await userEvent.click(screen.getByRole('button', { name: 'Suspend account' }));

    expect(await screen.findByText('You cannot suspend your own account.')).toBeInTheDocument();
    expect(screen.getByText('Amara Okafor')).toBeInTheDocument();
    expect(refreshMock).not.toHaveBeenCalled();
  });

  it('opens a read-only view of an account', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ redirectTo: '/dashboard/freelancer' }),
    } as unknown as Response);
    renderList();

    const actions = screen.getByRole('group', { name: 'Actions for Amara Okafor' });
    await userEvent.click(within(actions).getByRole('button', { name: /View the app as Amara Okafor/i }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/admin/accounts/a1/view-as',
        expect.objectContaining({ method: 'POST', body: JSON.stringify({ role: 'freelancer' }) })
      )
    );
    await waitFor(() => expect(assignMock).toHaveBeenCalledWith('/dashboard/freelancer'));
  });

  it('offers a button for each workspace when someone has both roles', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ redirectTo: '/dashboard' }) } as unknown as Response);
    renderList({}, [{ ...account, roles: ['freelancer', 'editor'] }]);

    expect(screen.getByText(/Editor and Freelancer/)).toBeInTheDocument();

    const actions = screen.getByRole('group', { name: 'Actions for Amara Okafor' });
    const editor = within(actions).getByRole('button', { name: /\(editor\)/ });
    const freelancer = within(actions).getByRole('button', { name: /\(freelancer\)/ });

    await userEvent.click(editor);
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/admin/accounts/a1/view-as',
        expect.objectContaining({ body: JSON.stringify({ role: 'editor' }) })
      )
    );

    await userEvent.click(freelancer);
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/admin/accounts/a1/view-as',
        expect.objectContaining({ body: JSON.stringify({ role: 'freelancer' }) })
      )
    );
  });

  it('offers no workspace to view for someone without a role', () => {
    renderList({}, [{ ...account, roles: [] }]);

    expect(screen.getByText(/No role/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /View the app as/i })).not.toBeInTheDocument();
  });

  it('says how many of the matching accounts are on screen', () => {
    render(
      <ToastProvider>
        <AccountList accounts={[account]} total={812} counts={{ active: 812, suspended: 9 }} filters={filters} />
      </ToastProvider>
    );

    expect(screen.getByText(/Showing 1 of 812/)).toBeInTheDocument();
    expect(screen.getByText(/narrow the search to see more/i)).toBeInTheDocument();
  });

  it('says the accounts could not be loaded instead of showing none', () => {
    render(
      <ToastProvider>
        <AccountList accounts={[]} total={0} counts={{ active: 0, suspended: 0 }} filters={filters} loadFailed />
      </ToastProvider>
    );

    expect(screen.getByRole('alert')).toHaveTextContent('We couldn’t load the accounts.');
    expect(screen.queryByText('No accounts found')).not.toBeInTheDocument();
  });
});
