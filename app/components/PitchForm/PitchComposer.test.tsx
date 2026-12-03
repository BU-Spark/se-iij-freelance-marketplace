import { fireEvent, render, screen } from '@testing-library/react';
import { useAuth } from '@clerk/nextjs';
import { PitchComposer } from './PitchComposer';
import { pitchSlug, pitchInviteEmails, validatePitch, EMPTY_PITCH } from './pitchForm.utils';

jest.mock('@clerk/nextjs', () => ({ useAuth: jest.fn() }));
const auth = jest.mocked(useAuth);
const account = (userId: string) => auth.mockReturnValue({ userId, isLoaded: true } as ReturnType<typeof useAuth>);
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

/** Fills every field the composer needs before a send can reach the API */
const fillValidDraft = () => {
  change('Pitch title', 'City budget investigation');
  change('Recipient editor email', 'editor@example.com');
  fireEvent.click(screen.getByRole('button', { name: /Politics/ }));
  change('Summary', 'Follow the money');
  change('Story angle and reporting plan', 'Interview residents and examine public records.');
  change('Location', 'Remote');
  change('Proposed length or duration', '1200 words');
  change('Proposed delivery date', '2099-12-01');
  change('Proposed compensation', '0.75');
};

/** Stubs the pitches API with a fixed response */
const respond = (status: number, body: unknown) => {
  const fetchMock = jest.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body });
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
};

const OPEN_ASSIGNMENTS = [
  { id: 'a-1', title: 'School board recap' },
  { id: 'a-2', title: 'Transit fare hearing' },
];

/** Renders the composer and waits for its assignment picker to finish loading */
const renderComposer = async () => {
  const view = render(<PitchComposer />);
  await screen.findByRole('option', { name: 'School board recap' });
  return view;
};

beforeEach(() => {
  localStorage.clear();
  account('user-a');
  // the composer loads the open assignments for its picker on mount
  respond(200, { items: OPEN_ASSIGNMENTS });
});
afterEach(() => jest.restoreAllMocks());

it('generates stable slugs and validates structured compensation and invites', () => {
  expect(pitchSlug('  Café: City Budget! ')).toBe('cafe-city-budget');
  expect(pitchInviteEmails('a@example.com, A@example.com; b@example.com')).toEqual(['a@example.com', 'b@example.com']);
  const errors = validatePitch(
    {
      ...EMPTY_PITCH,
      deadline: '2020-01-01',
      inviteEmails: 'bad-email',
      compensation: { amount: '-5', currency: 'USD', unit: 'word' },
    },
    '2030-01-01'
  );
  expect(errors.compensation).toBeTruthy();
  expect(errors.inviteEmails).toBeTruthy();
  expect(errors.deadline).toBeTruthy();
});

it('validates the pitch, sends it, and forgets the saved draft', async () => {
  await renderComposer();
  fireEvent.click(screen.getByRole('button', { name: 'Send pitch' }));
  expect(screen.getByRole('alert')).toHaveTextContent('correct the highlighted fields');
  // Error text is associated separately, keeping the input names stable.
  fillValidDraft();
  expect(screen.queryByLabelText(/slug/i)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Politics/ })).toHaveAttribute('aria-pressed', 'true');

  const fetchMock = respond(201, { pitch: { id: 'pitch-1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send pitch' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Pitch sent');
  expect(fetchMock).toHaveBeenCalledWith('/api/pitches', expect.objectContaining({ method: 'POST' }));
  // the draft is only forgotten once the API has it
  expect(localStorage.getItem('iij:pitch-draft:user-a')).toBeNull();
  expect(screen.getByLabelText('Pitch title')).toHaveValue('City budget investigation');
});

it('shows the field errors the API reports', async () => {
  await renderComposer();
  fillValidDraft();
  respond(400, {
    error: 'We could not find an editor with that email.',
    errors: { editorEmail: 'We could not find an editor with that email.' },
  });

  fireEvent.click(screen.getByRole('button', { name: 'Send pitch' }));

  expect(await screen.findByRole('alert')).toHaveTextContent(/could not find an editor/i);
  expect(screen.getByLabelText('Recipient editor email')).toHaveAttribute('aria-invalid', 'true');
  // the draft survives a failed send
  expect(localStorage.getItem('iij:pitch-draft:user-a')).not.toBeNull();
});

it('says when the same pitch was already sent to that editor', async () => {
  await renderComposer();
  fillValidDraft();
  respond(409, { error: 'You have already sent this pitch to that editor.' });

  fireEvent.click(screen.getByRole('button', { name: 'Send pitch' }));

  expect(await screen.findByRole('alert')).toHaveTextContent(/already sent/i);
});

it('restores partial drafts and isolates signed-in accounts', async () => {
  const view = await renderComposer();
  change('Pitch title', 'My unfinished idea');
  view.unmount();
  const restored = await renderComposer();
  expect(screen.getByLabelText('Pitch title')).toHaveValue('My unfinished idea');
  account('user-b');
  restored.rerender(<PitchComposer />);
  expect(screen.getByLabelText('Pitch title')).toHaveValue('');
  await screen.findByRole('option', { name: 'School board recap' });
});

it('handles damaged drafts and blocked storage', async () => {
  localStorage.setItem('iij:pitch-draft:user-a', '{bad');
  await renderComposer();
  expect(screen.getByRole('alert')).toHaveTextContent('could not be loaded');
  change('Pitch title', 'Retained in form');
  jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Blocked');
  });
  change('Pitch title', 'Retained in form!');
  expect(screen.getByRole('alert')).toHaveTextContent('Unable to save');
  expect(screen.getByLabelText('Pitch title')).toHaveValue('Retained in form!');
});

it('links the pitch to an open assignment and sends its id', async () => {
  await renderComposer();
  const picker = screen.getByLabelText('Related assignment (optional)');

  fireEvent.change(picker, { target: { value: 'a-2' } });
  fillValidDraft();
  const fetchMock = respond(201, { pitch: { id: 'pitch-1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send pitch' }));

  await screen.findByText(/Pitch sent/);
  const [, init] = fetchMock.mock.calls.find(([url]) => url === '/api/pitches')!;
  expect(JSON.parse(init.body)).toMatchObject({ assignmentId: 'a-2' });
});

it('still lets a pitch go out on its own when assignments fail to load', async () => {
  respond(500, { error: 'boom' });
  jest.spyOn(console, 'error').mockImplementation(() => {});
  render(<PitchComposer />);

  expect(await screen.findByText(/could not be loaded/)).toBeInTheDocument();
  expect(screen.getByLabelText('Related assignment (optional)')).toHaveValue('');
});

it('restores drafts saved before the picker existed', async () => {
  const oldDraft: Record<string, unknown> = { ...EMPTY_PITCH, title: 'Old idea' };
  delete oldDraft.assignmentId;
  localStorage.setItem('iij:pitch-draft:user-a', JSON.stringify(oldDraft));
  await renderComposer();

  expect(screen.getByLabelText('Pitch title')).toHaveValue('Old idea');
  expect(screen.getByLabelText('Related assignment (optional)')).toHaveValue('');
});

it('preselects the assignment the freelancer came from, even past the first page', async () => {
  localStorage.setItem(
    'iij:pitch-draft:user-a',
    JSON.stringify({ ...EMPTY_PITCH, title: 'Saved idea', assignmentId: 'a-1' })
  );
  render(<PitchComposer initialAssignment={{ id: 'a-9', title: 'Older open assignment' }} />);
  await screen.findByRole('option', { name: 'School board recap' });

  expect(screen.getByLabelText('Pitch title')).toHaveValue('Saved idea');
  expect(screen.getByLabelText('Related assignment (optional)')).toHaveValue('a-9');
  expect(screen.getByRole('option', { name: 'Older open assignment' })).toBeInTheDocument();
});

it('opens a revision filled in, without touching the new-pitch draft', async () => {
  localStorage.setItem('iij:pitch-draft:user-a', JSON.stringify({ ...EMPTY_PITCH, title: 'Unrelated idea' }));
  const draft = { ...EMPTY_PITCH, title: 'City budget (revised)', editorEmail: 'editor@example.com' };
  render(<PitchComposer revision={{ pitchId: 'p-1', draft }} />);
  await screen.findByRole('option', { name: 'School board recap' });

  expect(screen.getByLabelText('Pitch title')).toHaveValue('City budget (revised)');
  expect(screen.getByLabelText('Recipient editor email')).toHaveValue('editor@example.com');

  change('Summary', 'Tighter angle');
  expect(JSON.parse(localStorage.getItem('iij:pitch-draft:user-a:revise:p-1') ?? '{}').summary).toBe('Tighter angle');
  expect(JSON.parse(localStorage.getItem('iij:pitch-draft:user-a') ?? '{}').title).toBe('Unrelated idea');
});
