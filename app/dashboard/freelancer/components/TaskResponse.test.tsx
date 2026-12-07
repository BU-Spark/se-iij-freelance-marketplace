import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '../../../components/Toast/ToastProvider';
import { TaskResponse } from './TaskResponse';

const ok = async () => ({ ok: true as const });
const at = '2026-11-27T00:00:00Z';

it('takes interest back when "Interested ✓" is clicked again', async () => {
  const withdraw = jest.fn(ok);
  render(
    <TaskResponse title="Budget vote" response={{ kind: 'interested', at }} respond={jest.fn(ok)} withdraw={withdraw} />
  );
  expect(screen.getByText("You've signaled interest. The editor will follow up.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Interested ✓' }));
  expect(withdraw).toHaveBeenCalled();
});

it('declines an invitation in one click, with no feedback dialog', async () => {
  const respond = jest.fn(ok);
  render(<TaskResponse title="Budget vote" canDecline respond={respond} withdraw={jest.fn(ok)} />);

  await userEvent.click(screen.getByRole('button', { name: 'Decline' }));

  expect(respond).toHaveBeenCalledWith({ kind: 'declined' });
  expect(screen.queryByRole('button', { name: 'Send decline' })).not.toBeInTheDocument();
});

it('offers Undo after hiding an invitation', async () => {
  const withdraw = jest.fn(ok);
  render(
    <ToastProvider>
      <TaskResponse title="Budget vote" canDecline respond={jest.fn(ok)} withdraw={withdraw} />
    </ToastProvider>
  );

  await userEvent.click(screen.getByRole('button', { name: 'Decline' }));
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }));

  expect(withdraw).toHaveBeenCalled();
});

it('does not offer Decline on an open call', () => {
  render(<TaskResponse title="Budget vote" respond={jest.fn(ok)} withdraw={jest.fn(ok)} />);

  expect(screen.queryByRole('button', { name: 'Decline' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: "I'm interested" })).toBeInTheDocument();
});

it('offers Show again while the card is in the Hidden view', async () => {
  const withdraw = jest.fn(ok);
  render(
    <TaskResponse
      title="Budget vote"
      hidden
      response={{ kind: 'declined', at }}
      respond={jest.fn(ok)}
      withdraw={withdraw}
    />
  );

  expect(screen.getByText('Hidden from your feed.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Show again' }));
  expect(withdraw).toHaveBeenCalled();
});

it('sends a proposal and shows it as sent', async () => {
  const respond = jest.fn(ok);
  const { rerender } = render(<TaskResponse title="Budget vote" respond={respond} withdraw={jest.fn(ok)} />);
  await userEvent.click(screen.getByRole('button', { name: 'Negotiate' }));
  await userEvent.type(screen.getByLabelText('Proposed changes'), '$900');
  await userEvent.click(screen.getByRole('button', { name: 'Send proposal' }));
  expect(respond).toHaveBeenCalledWith({ kind: 'negotiating', proposal: '$900' });

  rerender(
    <TaskResponse
      title="Budget vote"
      response={{ kind: 'negotiating', proposal: '$900', at }}
      respond={respond}
      withdraw={jest.fn(ok)}
    />
  );
  expect(screen.getByRole('button', { name: 'Negotiating…' })).toBeInTheDocument();
  expect(screen.getByText('Proposed changes sent')).toBeInTheDocument();
  expect(screen.getByText('$900')).toBeInTheDocument();
});

it('signals interest and shows the error when saving fails', async () => {
  const respond = jest.fn(async () => ({ ok: false as const, error: 'Unable to save your answer right now.' }));
  render(<TaskResponse title="Budget vote" respond={respond} withdraw={jest.fn(ok)} />);
  expect(screen.getByText('Signal interest to be considered.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: "I'm interested" }));
  expect(respond).toHaveBeenCalledWith({ kind: 'interested' });
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to save your answer right now.');
});
