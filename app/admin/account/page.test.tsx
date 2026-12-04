import { render, screen, within } from '@testing-library/react';
import { useUser } from '@clerk/nextjs';
import { ToastProvider } from '../../components/Toast/ToastProvider';
import AdminAccountPage from './page';

jest.mock('@clerk/nextjs', () => ({ useUser: jest.fn() }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh: jest.fn() }) }));

const user = jest.mocked(useUser);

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
      primaryEmailAddress: { emailAddress: 'joe@example.com' },
      update: jest.fn(),
    },
    isLoaded: true,
  } as unknown as ReturnType<typeof useUser>);
});

describe('AdminAccountPage', () => {
  it('shows the signed-in name and email', () => {
    renderPage();

    const nameCard = screen.getByText('Name').closest('section') as HTMLElement;
    expect(within(nameCard).getByDisplayValue('Joe')).toBeInTheDocument();
    expect(within(nameCard).getByDisplayValue('Lam')).toBeInTheDocument();
    expect(within(nameCard).getByText('joe@example.com')).toBeInTheDocument();
  });
});
