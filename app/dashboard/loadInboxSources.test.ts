/**
 * @jest-environment node
 */
import { listInvitesForFreelancer } from '../../lib/roster';
import { loadInboxSources } from './loadInboxSources';

jest.mock('../../lib/roster', () => ({ listInvitesForFreelancer: jest.fn() }));

const invitesMock = listInvitesForFreelancer as jest.Mock;

describe('loadInboxSources', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    invitesMock.mockResolvedValue([]);
  });

  it('reads roster invites for a freelancer', async () => {
    invitesMock.mockResolvedValue([
      { editorId: 'e-1', editorName: 'Sam', invitedAt: '2026-11-19', status: 'pending' },
      { editorId: 'e-2', editorName: 'Jo', invitedAt: '2026-11-18', status: 'accepted' },
    ]);

    const { savedBy } = await loadInboxSources('clerk-1', ['freelancer']);

    expect(savedBy).toEqual([
      expect.objectContaining({ editorId: 'e-1', answered: false }),
      expect.objectContaining({ editorId: 'e-2', answered: true }),
    ]);
  });

  it('reads nothing on the server for an editor', async () => {
    expect(await loadInboxSources('clerk-1', ['editor'])).toEqual({ savedBy: [] });
    expect(invitesMock).not.toHaveBeenCalled();
  });

  it('leaves the inbox empty when the read fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    invitesMock.mockRejectedValue(new Error('ECONNREFUSED'));

    expect(await loadInboxSources('clerk-1', ['freelancer'])).toEqual({ savedBy: [] });
  });
});
