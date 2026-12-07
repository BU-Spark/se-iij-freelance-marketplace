import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import PitchInbox from './PitchInbox';
import { PITCHES } from '../../../test/fixtures/pitches';
import type { ApplicationReview } from '../../types/applications.types';

// the chat has its own tests; applications never open one
jest.mock('../../components/PitchChat/PitchChat', () => ({ __esModule: true, default: () => <div /> }));

const APPLICATION: ApplicationReview = {
  id: 'a-1:f-1',
  assignmentId: 'a-1',
  assignmentTitle: 'Election night live blog',
  category: 'Reporting/Writing',
  location: 'Remote',
  compensation: '750',
  deadline: null,
  freelancerId: 'f-1',
  name: 'Sam Rivera',
  note: 'I covered the last three cycles.',
  samples: ['https://example.com/elections'],
  rate: '',
  status: 'new',
  feedback: null,
  submittedAt: new Date(Date.now() - 60 * 60 * 1000),
};

const fetchMock = jest.fn();

const inbox = () => screen.getByRole('region', { name: 'Inbox' });
const applicationCard = () => within(inbox()).getByRole('button', { name: /Election night live blog/ });
const tab = (name: string) =>
  within(screen.getByRole('group', { name: /filter pitches/i })).getByRole('button', { name });
const action = (name: RegExp) =>
  within(screen.getByRole('group', { name: 'Application decision' })).getByRole('button', { name });
const reviewUrl = `/api/assignments/${APPLICATION.assignmentId}/applicants/${APPLICATION.freelancerId}`;

type SentBody = { status?: string; feedback?: { decision: 'accepted' | 'rejected' | 'revision_requested' } };

/** The status each decision lands on, mirroring `STATUS_FOR_DECISION` */
const STATUS_FOR_DECISION = { accepted: 'accepted', rejected: 'declined', revision_requested: 'negotiating' };

/** Answers like the API does: feedback carries its own status, a plain status keeps itself */
const respond = (init?: RequestInit) => {
  const body = JSON.parse((init?.body as string) ?? '{}') as SentBody;
  const status = body.status ?? STATUS_FOR_DECISION[body.feedback!.decision];
  return { ok: true, status: 200, json: async () => ({ status }) };
};

describe('PitchInbox applications', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockImplementation((_url: string, init?: RequestInit) => Promise.resolve(respond(init)));
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  it('adds applications to the All list beside the pitches', async () => {
    render(<PitchInbox pitches={PITCHES} applications={[APPLICATION]} />);

    expect(applicationCard()).toBeInTheDocument();
    expect(applicationCard()).toHaveTextContent('Application');
    expect(applicationCard()).toHaveTextContent('Sam Rivera');
    // let the background "reviewed" call for the open pitch settle
    await act(async () => {});
  });

  it('opens a deep-linked application on the Applied tab for review', async () => {
    render(
      <PitchInbox pitches={PITCHES} applications={[APPLICATION]} editorId="ed1" initialApplicationId={APPLICATION.id} />
    );

    expect(tab('Applied')).toHaveAttribute('aria-pressed', 'true');
    expect(applicationCard()).toHaveAttribute('aria-pressed', 'true');

    const detail = screen.getByRole('region', { name: /application details/i });
    expect(within(detail).getByRole('heading', { name: 'Election night live blog' })).toBeInTheDocument();
    expect(within(detail).getByText('I covered the last three cycles.')).toBeInTheDocument();
    expect(within(detail).getByText('https://example.com/elections')).toBeInTheDocument();
    expect(within(detail).getByRole('region', { name: 'Review this application' })).toBeInTheDocument();

    // opening a new application marks it reviewed, without deciding it
    await waitFor(() => expect(within(applicationCard()).getByText('Reviewed')).toBeInTheDocument());
    expect(fetchMock).toHaveBeenCalledWith(
      reviewUrl,
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ status: 'reviewed' }) })
    );
  });

  it('shows only applications under the Applied tab', async () => {
    render(<PitchInbox pitches={PITCHES} applications={[APPLICATION]} />);

    fireEvent.click(tab('Applied'));

    expect(applicationCard()).toBeInTheDocument();
    expect(within(inbox()).queryByRole('button', { name: /Shadow budget city hall/ })).not.toBeInTheDocument();
    // let the pitch and application "reviewed" calls settle
    await act(async () => {});
  });

  it('says so when there are no applications yet', async () => {
    render(<PitchInbox pitches={PITCHES} />);

    fireEvent.click(tab('Applied'));

    expect(screen.getByText('No applications yet.')).toBeInTheDocument();
    // let the background "reviewed" call for the open pitch settle
    await act(async () => {});
  });

  it('saves an accept decision on the application', async () => {
    render(<PitchInbox pitches={PITCHES} applications={[APPLICATION]} initialApplicationId={APPLICATION.id} />);
    // let the background "reviewed" call settle before breaking the status
    await waitFor(() => expect(within(applicationCard()).getByText('Reviewed')).toBeInTheDocument());

    fireEvent.click(action(/^Accept/));
    fireEvent.change(screen.getByLabelText('Comments'), { target: { value: 'Great fit.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit feedback' }));

    await waitFor(() => expect(within(applicationCard()).getByText('Accepted')).toBeInTheDocument());
    expect(fetchMock).toHaveBeenLastCalledWith(
      reviewUrl,
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({
          feedback: { decision: 'accepted', comments: 'Great fit.', strengths: '', improvements: '' },
        }),
      })
    );
    expect(screen.getByRole('region', { name: 'Latest application feedback' })).toHaveTextContent('Great fit.');
  });
});
