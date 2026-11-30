import { render, screen } from '@testing-library/react';
import AdminLoadError from './AdminLoadError';

describe('AdminLoadError', () => {
  it('tells the admin what failed and what to do about it', () => {
    render(<AdminLoadError what="the accounts" />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('We couldn’t load the accounts.');
    expect(alert).toHaveTextContent('Reload the page to try again.');
  });

  it('offers an optional way out', () => {
    render(<AdminLoadError what="the inbox" action={<a href="/admin">Reload</a>} />);

    expect(screen.getByRole('link', { name: 'Reload' })).toHaveAttribute('href', '/admin');
  });
});
