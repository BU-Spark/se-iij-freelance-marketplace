/**
 * @jest-environment node
 */
import { auth } from '@clerk/nextjs/server';
import { saveOrganizationPage } from '../../../lib/organizationPages';
import { POST } from './route';

jest.mock('@clerk/nextjs/server', () => ({ auth: jest.fn() }));
jest.mock('../../../lib/organizationPages', () => ({ saveOrganizationPage: jest.fn() }));

const authMock = auth as unknown as jest.Mock;
const saveMock = saveOrganizationPage as unknown as jest.Mock;
const consoleMock = jest.spyOn(console, 'error').mockImplementation(() => {});

const details = {
  name: ' Harbor Desk ',
  website: 'https://harbordesk.org/',
  city: 'Boston',
  reach: 'local',
  tagline: 'Waterfront news',
  bio: 'We cover the harbor.',
  beats: ['Climate/Environment'],
  rate: '',
};

const post = (body: unknown) =>
  POST(new Request('http://localhost/api/organizations', { method: 'POST', body: JSON.stringify(body) }));

afterAll(() => consoleMock.mockRestore());

beforeEach(() => {
  jest.clearAllMocks();
  authMock.mockResolvedValue({ userId: 'clerk-1' });
  saveMock.mockResolvedValue({ id: 'org-1' });
});

describe('POST /api/organizations', () => {
  it('refuses anonymous callers', async () => {
    authMock.mockResolvedValue({ userId: null });

    expect((await post(details)).status).toBe(401);
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('saves tidied details under the signed-in account', async () => {
    const response = await post(details);

    expect(response.status).toBe(201);
    expect(saveMock).toHaveBeenCalledWith('clerk-1', { ...details, name: 'Harbor Desk', website: 'harbordesk.org' });
  });

  it.each([
    ['a missing body', null],
    ['an unknown reach', { ...details, reach: 'toString' }],
    ['a beat that is not text', { ...details, beats: [7] }],
    ['an oversized field', { ...details, bio: 'a'.repeat(4001) }],
    ['a blank name', { ...details, name: '  ' }],
  ])('rejects %s', async (_label, body) => {
    expect((await post(body)).status).toBe(400);
    expect(saveMock).not.toHaveBeenCalled();
  });

  it('reports a database failure', async () => {
    saveMock.mockRejectedValue(new Error('down'));

    expect((await post(details)).status).toBe(500);
  });
});
