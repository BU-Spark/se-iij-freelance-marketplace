import { render, screen } from '@testing-library/react';
import AuthPanel from './AuthPanel';

describe('AuthPanel', () => {
  it('shows the step label and a heading with the page id', () => {
    render(
      <AuthPanel eyebrow="Welcome back" title="Log in to StoryMatch" titleId="login-title">
        <form />
      </AuthPanel>
    );

    expect(screen.getByText('Welcome back')).toBeInTheDocument();
    const heading = screen.getByRole('heading', { level: 1, name: 'Log in to StoryMatch' });
    expect(heading).toHaveAttribute('id', 'login-title');
  });

  it('shows the intro when there is one and skips it otherwise', () => {
    const { rerender } = render(
      <AuthPanel
        eyebrow="Account help"
        title="Reset your password"
        titleId="forgot-password-title"
        intro="We will email a code."
      >
        <form />
      </AuthPanel>
    );
    expect(screen.getByText('We will email a code.')).toBeInTheDocument();

    rerender(
      <AuthPanel eyebrow="All done" title="Your page is ready" titleId="org-signup-title">
        <p>Done</p>
      </AuthPanel>
    );
    expect(screen.queryByText('We will email a code.')).not.toBeInTheDocument();
    expect(screen.getByText('Done')).toBeInTheDocument();
  });

  it('links the logo back home for screen readers', () => {
    render(
      <AuthPanel eyebrow="Join the desk" title="Create your account" titleId="signup-title">
        <form />
      </AuthPanel>
    );

    expect(screen.getByRole('link', { name: 'StoryMatch home' })).toHaveAttribute('href', '/');
  });

  it('merges a page class onto the panel and keeps it labelled by the heading', () => {
    render(
      <AuthPanel eyebrow="Step 1 of 2" title="Sign up your newsroom" titleId="org-signup-title" className="widePanel">
        <form />
      </AuthPanel>
    );

    const panel = screen.getByRole('region', { name: 'Sign up your newsroom' });
    expect(panel.tagName).toBe('SECTION');
    expect(panel).toHaveClass('widePanel');
    expect(panel).toHaveAttribute('aria-labelledby', 'org-signup-title');
  });

  it('renders the page content inside the panel', () => {
    render(
      <AuthPanel eyebrow="Welcome back" title="Log in to StoryMatch" titleId="login-title">
        <form aria-label="Log in form" />
      </AuthPanel>
    );

    const panel = screen.getByRole('region', { name: 'Log in to StoryMatch' });
    expect(panel).toContainElement(screen.getByRole('form', { name: 'Log in form' }));
  });
});
