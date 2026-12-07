import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '../../../components/Toast/ToastProvider';
import { TaskResponse } from './TaskResponse';

const ok = async () => ({ ok: true as const });
const at = '2026-11-27T00:00:00Z';
const assignment = (id: string) => ({ id, title: 'Budget vote', compensation: '750', deadline: new Date(2030, 0, 4) });
const sent = {
  note: 'I cover city hall.',
  samples: ['https://example.com/a'],
  rate: '',
  sentAt: '2026-12-03T12:00:00Z',
};

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue({ ok: true, status: 200, json: async () => ({ application: sent }) });
  global.fetch = fetchMock;
});

it('offers Apply on an open call, with no decline, interest or negotiation buttons', () => {
  render(<TaskResponse assignment={assignment('a-1')} respond={jest.fn(ok)} withdraw={jest.fn(ok)} />);
  expect(screen.getByText('Apply to be considered.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Apply: Budget vote' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /decline|interested|negotiate/i })).not.toBeInTheDocument();
});

it('opens the application form straight from the card and sends it', async () => {
  render(<TaskResponse assignment={assignment('a-2')} respond={jest.fn(ok)} withdraw={jest.fn(ok)} />);
  await userEvent.click(screen.getByRole('button', { name: 'Apply: Budget vote' }));
  expect(screen.getByRole('dialog', { name: 'Apply for this assignment' })).toBeInTheDocument();

  await userEvent.type(screen.getByLabelText('Why are you a good fit?'), 'I cover city hall.');
  await userEvent.type(screen.getByLabelText('Work sample 1'), 'example.com/a');
  await userEvent.click(screen.getByLabelText(/I can deliver by/));
  await userEvent.click(screen.getByRole('button', { name: 'Send application' }));

  expect(fetchMock).toHaveBeenCalledWith(
    '/api/assignments/a-2/application',
    expect.objectContaining({ method: 'PUT' })
  );
  expect(await screen.findByText(/✓ Applied/)).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'View or edit application: Budget vote' })).toBeInTheDocument();
});

it('reopens a sent application to view or edit it', async () => {
  render(
    <TaskResponse assignment={assignment('a-3')} application={sent} respond={jest.fn(ok)} withdraw={jest.fn(ok)} />
  );
  await userEvent.click(screen.getByRole('button', { name: 'View or edit application: Budget vote' }));
  expect(screen.getByRole('dialog', { name: 'Your application' })).toBeInTheDocument();
  expect(screen.getByLabelText('Why are you a good fit?')).toHaveValue('I cover city hall.');
});

it('declines an invitation in one click, with no feedback dialog', async () => {
  const respond = jest.fn(ok);
  render(<TaskResponse assignment={assignment('a-4')} canDecline respond={respond} withdraw={jest.fn(ok)} />);

  await userEvent.click(screen.getByRole('button', { name: 'Decline' }));

  expect(respond).toHaveBeenCalledWith({ kind: 'declined' });
  expect(screen.queryByRole('button', { name: 'Send decline' })).not.toBeInTheDocument();
});

it('keeps signalling interest available on an invitation', async () => {
  const respond = jest.fn(ok);
  render(<TaskResponse assignment={assignment('a-5')} canDecline respond={respond} withdraw={jest.fn(ok)} />);
  expect(screen.getByText('Signal interest to be considered.')).toBeInTheDocument();
  // an invitation cannot be applied to: the server only takes applications for open work
  expect(screen.queryByRole('button', { name: /^Apply/ })).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole('button', { name: "I'm interested" }));

  expect(respond).toHaveBeenCalledWith({ kind: 'interested' });
});

it('takes interest back when "Interested ✓" is clicked again', async () => {
  const withdraw = jest.fn(ok);
  render(
    <TaskResponse
      assignment={assignment('a-5')}
      canDecline
      response={{ kind: 'interested', at }}
      respond={jest.fn(ok)}
      withdraw={withdraw}
    />
  );
  expect(screen.getByText("You've signaled interest. The editor will follow up.")).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Interested ✓' }));
  expect(withdraw).toHaveBeenCalled();
});

it('offers Undo after hiding an invitation', async () => {
  const withdraw = jest.fn(ok);
  render(
    <ToastProvider>
      <TaskResponse assignment={assignment('a-6')} canDecline respond={jest.fn(ok)} withdraw={withdraw} />
    </ToastProvider>
  );

  await userEvent.click(screen.getByRole('button', { name: 'Decline' }));
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }));

  expect(withdraw).toHaveBeenCalled();
});

it('offers Show again while the card is in the Hidden view', async () => {
  const withdraw = jest.fn(ok);
  render(
    <TaskResponse
      assignment={assignment('a-7')}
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

it('shows the error when a decline cannot be saved', async () => {
  const respond = jest.fn(async () => ({ ok: false as const, error: 'Unable to save your answer right now.' }));
  render(<TaskResponse assignment={assignment('a-8')} canDecline respond={respond} withdraw={jest.fn(ok)} />);
  await userEvent.click(screen.getByRole('button', { name: 'Decline' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to save your answer right now.');
});
