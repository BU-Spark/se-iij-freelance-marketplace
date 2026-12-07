import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NegotiateDialog } from './ResponseDialogs';

describe('NegotiateDialog', () => {
  it('needs a proposal before sending', async () => {
    const onSend = jest.fn();
    render(<NegotiateDialog assignmentTitle="Budget vote" onSend={onSend} onClose={jest.fn()} />);

    await userEvent.click(screen.getByRole('button', { name: 'Send proposal' }));

    expect(onSend).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('sends the proposed changes', async () => {
    const onSend = jest.fn();
    render(<NegotiateDialog assignmentTitle="Budget vote" onSend={onSend} onClose={jest.fn()} />);

    await userEvent.type(screen.getByLabelText('Proposed changes'), 'Deadline pushed one week');
    await userEvent.click(screen.getByRole('button', { name: 'Send proposal' }));

    expect(onSend).toHaveBeenCalledWith('Deadline pushed one week');
  });

  it('closes on cancel', async () => {
    const onClose = jest.fn();
    render(<NegotiateDialog assignmentTitle="Budget vote" onSend={jest.fn()} onClose={onClose} />);

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onClose).toHaveBeenCalled();
  });
});
