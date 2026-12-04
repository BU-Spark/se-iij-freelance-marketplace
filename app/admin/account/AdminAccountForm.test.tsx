import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useUser } from '@clerk/nextjs';
import { ToastProvider } from '../../components/Toast/ToastProvider';
import AdminAccountForm from './AdminAccountForm';

jest.mock('@clerk/nextjs', () => ({ useUser: jest.fn() }));
const refreshMock = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh: refreshMock }) }));

const userMock = jest.mocked(useUser);
const updateMock = jest.fn();
const originalFetch = global.fetch;
const fetchMock = jest.fn();

const renderForm = () =>
  render(
    <ToastProvider>
      <AdminAccountForm />
    </ToastProvider>
  );

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = fetchMock as unknown as typeof fetch;
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ name: 'Joseph Lam' }) });

  userMock.mockReturnValue({
    user: {
      firstName: 'Joe',
      lastName: 'Lam',
      primaryEmailAddress: { emailAddress: 'joe@example.com' },
      update: updateMock,
    },
    isLoaded: true,
  } as unknown as ReturnType<typeof useUser>);
});

afterAll(() => {
  global.fetch = originalFetch;
});

describe('AdminAccountForm', () => {
  it('prefills the name and sign-in email', () => {
    renderForm();

    expect(screen.getByLabelText('First name')).toHaveValue('Joe');
    expect(screen.getByLabelText('Last name')).toHaveValue('Lam');
    expect(screen.getByText('joe@example.com')).toBeInTheDocument();
  });

  it('saves to Clerk, syncs the users row and refreshes the sidebar', async () => {
    renderForm();

    const firstName = screen.getByLabelText('First name');
    await userEvent.clear(firstName);
    await userEvent.type(firstName, 'Joseph');
    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));

    expect(updateMock).toHaveBeenCalledWith({ firstName: 'Joseph', lastName: 'Lam' });
    expect(fetchMock).toHaveBeenCalledWith('/api/admin/me', expect.objectContaining({ method: 'PATCH' }));
    expect(JSON.parse(fetchMock.mock.lastCall[1].body)).toEqual({ firstName: 'Joseph', lastName: 'Lam' });
    expect(refreshMock).toHaveBeenCalled();
  });

  it('asks for a first name before saving anything', async () => {
    renderForm();

    await userEvent.clear(screen.getByLabelText('First name'));
    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));

    expect(await screen.findByText('Add your first name.')).toBeInTheDocument();
    expect(updateMock).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports a failed users-row sync without refreshing', async () => {
    fetchMock.mockResolvedValue({ ok: false, json: async () => ({ error: 'Sync failed' }) });
    renderForm();

    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Sync failed');
    expect(refreshMock).not.toHaveBeenCalled();
  });
});
