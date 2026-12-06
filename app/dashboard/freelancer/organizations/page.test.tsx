import { render, screen } from '@testing-library/react';
import { listOrganizationPages } from '../../../../lib/organizationPages';
import OrganizationsPage from './page';
import { TEST_ORGANIZATIONS } from './testOrganizations';

jest.mock('../../../../lib/organizationPages', () => ({ listOrganizationPages: jest.fn() }));

const listMock = listOrganizationPages as jest.Mock;
const views = () => screen.queryAllByRole('button', { name: /^View / });

describe('Organizations page', () => {
  it('lists only the posted newsrooms', async () => {
    listMock.mockResolvedValue(TEST_ORGANIZATIONS);

    render(await OrganizationsPage());

    expect(views()).toHaveLength(TEST_ORGANIZATIONS.length);
    expect(views()[0]).toHaveAccessibleName('View Harbor Desk');
    expect(screen.queryByText('The Meridian Post')).not.toBeInTheDocument();
  });

  it('says so when no newsroom has posted yet', async () => {
    listMock.mockResolvedValue([]);

    render(await OrganizationsPage());

    expect(views()).toHaveLength(0);
    expect(screen.getByRole('status')).toHaveTextContent(/no organizations yet/i);
  });

  it('shows only the error when loading fails', async () => {
    const consoleMock = jest.spyOn(console, 'error').mockImplementation(() => {});
    listMock.mockRejectedValue(new Error('down'));

    render(await OrganizationsPage());

    expect(screen.getByRole('alert')).toHaveTextContent(/could not be loaded/i);
    expect(views()).toHaveLength(0);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    consoleMock.mockRestore();
  });
});
