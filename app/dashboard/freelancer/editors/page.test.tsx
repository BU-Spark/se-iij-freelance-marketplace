import { render, screen } from '@testing-library/react';
import { listEditors } from '../../../../lib/organization';
import EditorsPage from './page';

jest.mock('../../../../lib/organization', () => ({ listEditors: jest.fn() }));

const listMock = listEditors as jest.Mock;

describe('Editors page', () => {
  it('shows a card for each editor in the database', async () => {
    listMock.mockResolvedValue([
      {
        id: 'user-1',
        name: 'Joey Lam',
        jobTitle: 'News editor',
        email: 'joey@example.com',
        location: 'Boston',
        desks: ['Politics'],
        organizationName: 'Commonwealth Ledger',
        organizationCity: 'Boston, MA',
      },
    ]);

    render(await EditorsPage());

    expect(screen.getByRole('heading', { name: 'Joey Lam' })).toBeInTheDocument();
    expect(screen.getByText('Commonwealth Ledger')).toBeInTheDocument();
  });

  it('says so when no editor has signed up yet', async () => {
    listMock.mockResolvedValue([]);

    render(await EditorsPage());

    expect(screen.getByRole('status')).toHaveTextContent('No editors yet');
  });

  it('says so when loading fails', async () => {
    const consoleMock = jest.spyOn(console, 'error').mockImplementation(() => {});
    listMock.mockRejectedValue(new Error('down'));

    render(await EditorsPage());

    expect(screen.getByRole('alert')).toHaveTextContent(/could not be loaded/i);
    consoleMock.mockRestore();
  });
});
