import { render, screen } from '@testing-library/react';
import { listOrganizationPages } from '../../../../lib/organizationPages';
import { ORGANIZATIONS } from './constants';
import OrganizationsPage from './page';

jest.mock('../../../../lib/organizationPages', () => ({ listOrganizationPages: jest.fn() }));

const listMock = listOrganizationPages as jest.Mock;
const views = () => screen.getAllByRole('button', { name: /^View / });

describe('Organizations page', () => {
  it('lists posted newsrooms ahead of the samples', async () => {
    listMock.mockResolvedValue([{ ...ORGANIZATIONS[0], id: 'org-1', name: 'Harbor Desk' }]);

    render(await OrganizationsPage());

    expect(views()).toHaveLength(ORGANIZATIONS.length + 1);
    expect(views()[0]).toHaveAccessibleName('View Harbor Desk');
  });

  it('still shows the samples and says so when loading fails', async () => {
    const consoleMock = jest.spyOn(console, 'error').mockImplementation(() => {});
    listMock.mockRejectedValue(new Error('down'));

    render(await OrganizationsPage());

    expect(screen.getByRole('alert')).toHaveTextContent(/could not be loaded/i);
    expect(views()).toHaveLength(ORGANIZATIONS.length);
    consoleMock.mockRestore();
  });
});
