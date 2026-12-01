import { act, fireEvent, render, screen } from '@testing-library/react';
import PitchChat from './PitchChat';
import { usePitchChat } from '../../hooks/usePitchChat';

jest.mock('../../hooks/usePitchChat');
const mockedHook = jest.mocked(usePitchChat);

const send = jest.fn();
const useChat = (overrides: Partial<ReturnType<typeof usePitchChat>> = {}) =>
  mockedHook.mockReturnValue({ messages: [], status: 'ready', send, sendError: null, ...overrides });

const message = (id: string, senderId: string, body: string) => ({
  id,
  conversationId: 'p1',
  senderId,
  body,
  createdAt: new Date('2030-03-04T15:00:00Z'),
});

beforeEach(() => send.mockReset());

describe('PitchChat', () => {
  it('stays closed while chat is not available', () => {
    useChat({ status: 'unavailable' });
    render(<PitchChat pitchId="p1" viewerId="u1" partnerLabel="Editor" />);

    expect(screen.getByText("Chat isn't available yet.")).toBeInTheDocument();
    expect(screen.getByLabelText('Message the editor')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
  });

  it('puts your messages under "You" and the other side under their label', () => {
    useChat({ messages: [message('m1', 'u1', 'Can we file by Friday?'), message('m2', 'f1', 'Yes, Friday works')] });
    render(<PitchChat pitchId="p1" viewerId="u1" partnerLabel="Freelancer" />);

    expect(screen.getByText('Can we file by Friday?').closest('li')).toHaveTextContent('You');
    expect(screen.getByText('Yes, Friday works').closest('li')).toHaveTextContent('Freelancer');
  });

  it('sends on Enter and clears the box once the message is stored', async () => {
    useChat();
    send.mockResolvedValue(true);
    render(<PitchChat pitchId="p1" viewerId="u1" partnerLabel="Editor" />);
    const input = screen.getByLabelText('Message the editor');

    fireEvent.change(input, { target: { value: 'Hello' } });
    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter' });
    });

    expect(send).toHaveBeenCalledWith('Hello');
    expect(input).toHaveValue('');
  });

  it('keeps Shift+Enter as a new line, and keeps the draft when a send fails', async () => {
    useChat({ sendError: 'Your message was not sent. Try again.' });
    send.mockResolvedValue(false);
    render(<PitchChat pitchId="p1" viewerId="u1" partnerLabel="Editor" />);
    const input = screen.getByLabelText('Message the editor');

    fireEvent.change(input, { target: { value: 'Hello' } });
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
    expect(send).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    });
    expect(input).toHaveValue('Hello');
    expect(screen.getByRole('alert')).toHaveTextContent('Your message was not sent.');
  });
});
