/**
 * @jest-environment node
 */
import { clerkClient } from '@clerk/nextjs/server';
import { sendRosterInvitation } from './invitations';

jest.mock('@clerk/nextjs/server', () => ({ clerkClient: jest.fn() }));

const clerkMock = clerkClient as unknown as jest.Mock;
const consoleMock = jest.spyOn(console, 'error').mockImplementation(() => {});

afterAll(() => consoleMock.mockRestore());

beforeEach(() => jest.clearAllMocks());

describe('sendRosterInvitation', () => {
  it('emails an invitation through Clerk', async () => {
    const createInvitation = jest.fn().mockResolvedValue({});
    clerkMock.mockResolvedValue({ invitations: { createInvitation } });

    await expect(sendRosterInvitation('jo@newsroom.example')).resolves.toBe(true);

    expect(createInvitation).toHaveBeenCalledWith({
      emailAddress: 'jo@newsroom.example',
      notify: true,
      ignoreExisting: true,
    });
  });

  it('reports a failed send instead of throwing', async () => {
    clerkMock.mockRejectedValue(new Error('clerk down'));

    await expect(sendRosterInvitation('jo@newsroom.example')).resolves.toBe(false);
  });
});
