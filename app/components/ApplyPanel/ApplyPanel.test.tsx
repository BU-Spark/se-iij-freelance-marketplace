import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ApplyPanel from './ApplyPanel';
import type { Assignment } from '../../types/assignments.types';

const assignment = (id: string): Assignment => ({
  id,
  organizationId: 'org-1',
  createdByUserId: 'user-1',
  title: 'Election night',
  description: 'Live coverage.',
  category: 'Reporting/Writing',
  slug: 'election-night',
  contact: 'Sam Desk',
  location: 'Remote',
  length: '800 words',
  deadline: new Date(2030, 0, 4),
  compensation: '750',
  status: 'open',
  createdAt: new Date(2030, 0, 1),
  updatedAt: new Date(2030, 0, 1),
});

const fillIn = async () => {
  await userEvent.type(screen.getByLabelText('Why are you a good fit?'), 'I covered the last two elections.');
  await userEvent.type(screen.getByLabelText('Work sample 1'), 'example.com/story');
  await userEvent.click(screen.getByLabelText(/I can deliver by/));
};

const fetchMock = jest.fn();
const saved = { note: 'Hello', samples: ['https://example.com/a'], rate: '', sentAt: '2026-12-03T12:00:00Z' };
const reply = (status: number, body: unknown) => ({ ok: status < 300, status, json: async () => body });

describe('ApplyPanel', () => {
  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue(reply(200, { application: saved }));
    global.fetch = fetchMock;
  });

  it('offers to pitch an idea on the assignment', () => {
    render(<ApplyPanel assignment={assignment('a 1')} />);
    expect(screen.getByRole('link', { name: 'Pitch on this' })).toHaveAttribute(
      'href',
      '/dashboard/freelancer/make-a-pitch?assignment=a%201'
    );
  });

  it('keeps a draft after the form is closed', async () => {
    render(<ApplyPanel assignment={assignment('draft')} />);

    await userEvent.click(screen.getByRole('button', { name: 'Apply: Election night' }));
    await userEvent.type(screen.getByLabelText('Why are you a good fit?'), 'Half written');
    await userEvent.click(screen.getByRole('button', { name: 'Close popup' }));
    await userEvent.click(screen.getByRole('button', { name: 'Continue application: Election night' }));

    expect(screen.getByLabelText('Why are you a good fit?')).toHaveValue('Half written');
  });

  it('sends, then withdraws only after confirming', async () => {
    render(<ApplyPanel assignment={assignment('send')} />);

    await userEvent.click(screen.getByRole('button', { name: 'Apply: Election night' }));
    await fillIn();
    await userEvent.click(screen.getByRole('button', { name: 'Send application' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Applied');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/assignments/send/application',
      expect.objectContaining({ method: 'PUT' })
    );

    await userEvent.click(screen.getByRole('button', { name: 'Withdraw' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, withdraw' }));
    expect(screen.getByRole('button', { name: 'Continue application: Election night' })).toBeInTheDocument();
  });

  it('keeps the form open and says why when the send fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    fetchMock.mockResolvedValue(reply(409, { error: 'This assignment is no longer taking applications.' }));
    render(<ApplyPanel assignment={assignment('closed')} />);
    await userEvent.click(screen.getByRole('button', { name: 'Apply: Election night' }));
    await fillIn();
    await userEvent.click(screen.getByRole('button', { name: 'Send application' }));

    expect(screen.getByRole('dialog')).toHaveTextContent('no longer taking applications');
  });

  it('shows an application sent earlier', () => {
    render(<ApplyPanel assignment={assignment('earlier')} application={saved} />);
    expect(screen.getByRole('status')).toHaveTextContent('Applied');
  });

  it('reuses the last work samples on the next application', async () => {
    const first = render(<ApplyPanel assignment={assignment('first')} />);
    await userEvent.click(screen.getByRole('button', { name: 'Apply: Election night' }));
    await userEvent.clear(screen.getByLabelText('Work sample 1'));
    await fillIn();
    await userEvent.click(screen.getByRole('button', { name: 'Send application' }));
    first.unmount();

    render(<ApplyPanel assignment={assignment('second')} />);
    await userEvent.click(screen.getByRole('button', { name: 'Apply: Election night' }));
    expect(screen.getByLabelText('Work sample 1')).toHaveValue('example.com/story');
  });
});
