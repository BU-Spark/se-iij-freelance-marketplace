/**
 * @jest-environment node
 */
import { db } from './db';
import { findOrganizationPageName, listOrganizationPages, saveOrganizationPage } from './organizationPages';
import { EMPTY_DETAILS } from '../app/organizations/signup/orgSignup';

jest.mock('./db', () => ({ db: { query: jest.fn() } }));

const queryMock = db.query as jest.Mock;

const row = {
  id: 'org-1',
  name: 'Harbor Desk',
  website: 'harbordesk.org',
  city: 'Boston',
  reach: 'local',
  tagline: 'Waterfront news',
  bio: 'We cover the harbor.',
  beats: ['Climate/Environment'],
  rate: '',
};

describe('organization pages', () => {
  beforeEach(() => queryMock.mockReset());

  it('turns rows into the pages freelancers read', async () => {
    queryMock.mockResolvedValue({ rows: [row] });

    await expect(listOrganizationPages()).resolves.toEqual([{ ...row, rate: '—', openAssignments: 0 }]);
  });

  it('reads a posted page name for an id', async () => {
    const id = '9f1d6c3e-2b4a-4c8d-9e7f-1a2b3c4d5e6f';
    queryMock.mockResolvedValue({ rows: [{ name: 'Harbor Desk' }] });

    await expect(findOrganizationPageName(id)).resolves.toBe('Harbor Desk');
    expect(queryMock).toHaveBeenCalledWith('SELECT name FROM organizations WHERE id = $1', [id]);
  });

  it('skips the query for a built-in sample desk', async () => {
    await expect(findOrganizationPageName('meridian')).resolves.toBeNull();
    expect(queryMock).not.toHaveBeenCalled();
  });

  it('keeps one page per account', async () => {
    queryMock.mockResolvedValue({ rows: [row] });

    await saveOrganizationPage('clerk-1', { ...EMPTY_DETAILS, name: 'Harbor Desk' });

    const [sql, params] = queryMock.mock.calls[0];
    expect(sql).toContain('ON CONFLICT (owner_clerk_id) DO UPDATE');
    expect(params.slice(0, 2)).toEqual(['clerk-1', 'Harbor Desk']);
  });
});
