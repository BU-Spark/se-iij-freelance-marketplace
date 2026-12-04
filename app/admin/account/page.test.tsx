import { render, screen, within } from '@testing-library/react';
import { useClerk, useUser } from '@clerk/nextjs';
import { ToastProvider } from '../../components/Toast/ToastProvider';
import AdminAccountPage from './page';

jest.mock('@clerk/nextjs', () => ({ useUser: jest.fn(), useClerk: jest.fn() }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh: jest.fn() }) }));

const user = jest.mocked(useUser);
const clerk = jest.mocked(useClerk);

const renderPage = () =>
  render(
    <ToastProvider>
      <AdminAccountPage />
    </ToastProvider>
  );

beforeEach(() => {
  user.mockReturnValue({
    user: {
      firstName: 'Joe',
      lastName: 'Lam',
      passwordEnabled: true,
      primaryEmailAddress: { emailAddress: 'joe@example.com', verification: { status: 'verified' } },
      // the session list is not this page's concern; a promise that never settles keeps it out of the way
      getSessions: jest.fn(() => new Promise<never[]>(() => {})),
      update: jest.fn(),
    },
    isLoaded: true,
  } as unknown as ReturnType<typeof useUser>);

  clerk.mockReturnValue({
    signOut: jest.fn(),
    session: { id: 'sess-1' },
  } as unknown as ReturnType<typeof useClerk>);
});

describe('AdminAccountPage', () => {
  it('shows the signed-in name and email', () => {
    renderPage();

    const nameCard = screen.getByText('Name').closest('section') as HTMLElement;
    expect(within(nameCard).getByDisplayValue('Joe')).toBeInTheDocument();
    expect(within(nameCard).getByDisplayValue('Lam')).toBeInTheDocument();
    expect(within(nameCard).getByText('joe@example.com')).toBeInTheDocument();
  });

  it('shows the sign-in and security cards', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: 'Sign-in & security' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sign-in email' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Password' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: "Where you're signed in" })).toBeInTheDocument();
  });

  it('offers to verify an unverified sign-in email', () => {
    user.mockReturnValue({
      user: {
        firstName: 'Joe',
        lastName: 'Lam',
        passwordEnabled: true,
        primaryEmailAddress: {
          emailAddress: 'joe@example.com',
          verification: { status: 'unverified' },
          prepareVerification: jest.fn(),
          attemptVerification: jest.fn(),
        },
        getSessions: jest.fn(() => new Promise<never[]>(() => {})),
        update: jest.fn(),
        reload: jest.fn(),
      },
      isLoaded: true,
    } as unknown as ReturnType<typeof useUser>);

    renderPage();

    expect(screen.getByRole('button', { name: 'Verify email' })).toBeInTheDocument();
  });
});
