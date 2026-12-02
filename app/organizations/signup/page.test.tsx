import { fireEvent, render, screen } from '@testing-library/react';
import OrganizationSignupPage from './page';

const push = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const signUp = {
  create: jest.fn(),
  prepareEmailAddressVerification: jest.fn(),
  attemptEmailAddressVerification: jest.fn(),
};
const setActive = jest.fn();
let signedIn = false;
jest.mock('@clerk/nextjs', () => ({ useAuth: () => ({ isSignedIn: signedIn }) }));
jest.mock('@clerk/nextjs/legacy', () => ({ useSignUp: () => ({ isLoaded: true, signUp, setActive }) }));

const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

const fillIn = () => {
  type(/^your name/i, 'Sam Rivera');
  type(/^work email/i, 'sam@signalroom.org');
  type(/^password$/i, 'correct-horse-battery');
  type(/^confirm password$/i, 'correct-horse-battery');
  fireEvent.click(screen.getByRole('button', { name: /continue/i }));
};

describe('Organization signup, step 1', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    signedIn = false;
  });

  it('asks only for the login details', () => {
    render(<OrganizationSignupPage />);

    expect(screen.getByRole('heading', { level: 1, name: /sign up your newsroom/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toHaveAttribute('type', 'password');
    expect(screen.queryByLabelText(/organization name/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /log in/i })).toHaveAttribute('href', '/login');
  });

  it('stays on the page and focuses the first problem', () => {
    render(<OrganizationSignupPage />);

    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    expect(screen.getByLabelText(/^your name/i)).toHaveFocus();
    expect(signUp.create).not.toHaveBeenCalled();
  });

  it('creates the account, verifies the email and moves on to the details', async () => {
    signUp.attemptEmailAddressVerification.mockResolvedValue({ status: 'complete', createdSessionId: 'session-1' });
    render(<OrganizationSignupPage />);

    fillIn();
    fireEvent.change(await screen.findByLabelText(/verification code/i), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: /verify email/i }));

    await screen.findByRole('button', { name: /verify email/i });
    expect(signUp.create).toHaveBeenCalledWith(expect.objectContaining({ emailAddress: 'sam@signalroom.org' }));
    expect(setActive).toHaveBeenCalledWith({ session: 'session-1' });
    expect(push).toHaveBeenCalledWith('/organizations/signup/details');
  });

  it('shows why the account could not be created', async () => {
    signUp.create.mockRejectedValueOnce({ errors: [{ message: 'That email address is taken.' }] });
    render(<OrganizationSignupPage />);

    fillIn();

    expect(await screen.findByRole('alert')).toHaveTextContent('That email address is taken.');
  });

  it('lets someone already logged in skip to the details', () => {
    signedIn = true;
    render(<OrganizationSignupPage />);

    expect(screen.getByRole('link', { name: /continue to your organization page/i })).toHaveAttribute(
      'href',
      '/organizations/signup/details'
    );
  });
});
