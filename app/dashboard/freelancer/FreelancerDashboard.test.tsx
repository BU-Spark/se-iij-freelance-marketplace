import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import FreelancerDashboard from './FreelancerDashboard';
import { SAMPLE_ASSIGNMENTS } from '../../../test/fixtures/assignments';
import type { DeskAssignment } from '../../types/dashboard.types';

const tasks: DeskAssignment[] = [
  ...Array.from({ length: 6 }, (_, index) => ({
    ...SAMPLE_ASSIGNMENTS[0],
    id: `open-${index}`,
    title: `Opportunity ${index}`,
    invitedIds: [],
    deadline: new Date(2030, 0, index + 1),
  })),
  { ...SAMPLE_ASSIGNMENTS[2], id: 'mine-invited', title: 'My invitation', invitedIds: ['me'] },
  { ...SAMPLE_ASSIGNMENTS[2], id: 'other-invited', title: 'Other invitation', invitedIds: ['other'] },
  { ...SAMPLE_ASSIGNMENTS[3], id: 'mine-active', title: 'My ongoing work', assignedToId: 'me' },
  { ...SAMPLE_ASSIGNMENTS[3], id: 'other-active', title: 'Other ongoing work', assignedToId: 'other' },
];
const feed = () => within(screen.getByRole('region', { name: 'Task feed' }));
// the All / Open / Invited / In progress toggle in the feed's heading, like the editor desk's
const statusButton = (name: string) =>
  within(screen.getByRole('group', { name: 'Filter assignments' })).getByRole('button', { name });

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

/** The answers the responses hook loads on mount */
const responses = (answers: Record<string, unknown>) => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ responses: answers }),
  }) as unknown as typeof fetch;
};

it('shows only personal in-progress tasks and excludes other private tasks', () => {
  render(<FreelancerDashboard assignments={tasks} freelancerId="me" />);
  const active = within(screen.getByRole('region', { name: 'In progress' }));
  expect(active.getByRole('heading', { name: 'My ongoing work' })).toBeInTheDocument();
  expect(screen.queryByText('Other ongoing work')).not.toBeInTheDocument();
  expect(screen.queryByText('Other invitation')).not.toBeInTheDocument();
  fireEvent.click(statusButton('Invited'));
  expect(feed().getAllByRole('article')).toHaveLength(1);
  expect(feed().getByText('My invitation')).toBeInTheDocument();
});

it('lists every matching task without paging, and narrows by search and status', () => {
  render(<FreelancerDashboard assignments={tasks} freelancerId="me" />);
  // 6 open, my invitation and my ongoing work: all on one page
  expect(feed().getAllByRole('article')).toHaveLength(8);
  expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Previous' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search' }), { target: { value: '  OPPORTUNITY  ' } });
  expect(feed().getAllByRole('article')).toHaveLength(6);
  expect(screen.getByRole('status')).toHaveTextContent('Showing 6 of 8 assignments');
  fireEvent.click(statusButton('In progress'));
  expect(screen.getByRole('status')).toHaveTextContent('No matching tasks');
  fireEvent.click(screen.getByRole('button', { name: /^Clear filters/ }));
  expect(screen.getByRole('searchbox', { name: 'Search' })).toHaveValue('');
  expect(feed().getAllByRole('article')).toHaveLength(8);
});

it('lists the closest match first when searching the feed', () => {
  const ranked: DeskAssignment[] = [
    { ...SAMPLE_ASSIGNMENTS[0], id: 'category-match', title: 'Daily briefing', category: 'Harbor', invitedIds: [] },
    { ...SAMPLE_ASSIGNMENTS[0], id: 'title-match', title: 'Harbor Commission vote', invitedIds: [] },
  ];
  render(<FreelancerDashboard assignments={ranked} freelancerId="me" />);

  fireEvent.change(screen.getByRole('searchbox', { name: 'Search' }), { target: { value: 'harbor' } });

  const [first] = feed().getAllByRole('article');
  expect(within(first).getByText('Harbor Commission vote')).toBeInTheDocument();
});

it('offers Relevance and Deadline in both directions without a search', () => {
  // the feed arrives newest first, so the later-due post here is the newer one
  const ranked: DeskAssignment[] = [
    { ...SAMPLE_ASSIGNMENTS[0], id: 'newer', title: 'Newer brief', deadline: new Date(2030, 0, 5), invitedIds: [] },
    { ...SAMPLE_ASSIGNMENTS[0], id: 'older', title: 'Older brief', deadline: new Date(2030, 0, 2), invitedIds: [] },
  ];
  render(<FreelancerDashboard assignments={ranked} freelancerId="me" />);
  const first = () => within(feed().getAllByRole('article')[0]);
  const sortBy = (value: string) => fireEvent.change(screen.getByLabelText('Sort by'), { target: { value } });

  // relevance descending is the default: newest first, and ascending turns it round
  expect(screen.getByLabelText('Sort by')).toHaveValue('relevance-desc');
  expect(first().getByText('Newer brief')).toBeInTheDocument();
  sortBy('relevance-asc');
  expect(first().getByText('Older brief')).toBeInTheDocument();

  // deadline ascending is due soonest first, descending due latest first
  sortBy('deadline-asc');
  expect(first().getByText('Older brief')).toBeInTheDocument();
  sortBy('deadline-desc');
  expect(first().getByText('Newer brief')).toBeInTheDocument();
});

it('orders a search by match under Relevance and by due date under Deadline', () => {
  const ranked: DeskAssignment[] = [
    { ...SAMPLE_ASSIGNMENTS[0], id: 'later', title: 'Later brief', deadline: new Date(2030, 0, 5), invitedIds: [] },
    {
      ...SAMPLE_ASSIGNMENTS[0],
      id: 'sooner',
      title: 'Daily roundup',
      category: 'Briefs',
      deadline: new Date(2030, 0, 2),
      invitedIds: [],
    },
  ];
  render(<FreelancerDashboard assignments={ranked} freelancerId="me" />);
  const first = () => within(feed().getAllByRole('article')[0]);
  const sortBy = (value: string) => fireEvent.change(screen.getByLabelText('Sort by'), { target: { value } });

  fireEvent.change(screen.getByRole('searchbox', { name: 'Search' }), { target: { value: 'brief' } });
  // relevance descending leads with the title match, ascending with the weaker category match
  expect(first().getByText('Later brief')).toBeInTheDocument();
  sortBy('relevance-asc');
  expect(first().getByText('Daily roundup')).toBeInTheDocument();

  // deadline ignores how well each matches
  sortBy('deadline-asc');
  expect(first().getByText('Daily roundup')).toBeInTheDocument();
  sortBy('deadline-desc');
  expect(first().getByText('Later brief')).toBeInTheDocument();
});

it('handles an empty feed', () => {
  render(<FreelancerDashboard assignments={[]} freelancerId="me" />);
  expect(screen.getByText('No assignments in progress.')).toBeInTheDocument();
  // an empty feed is not the same as filters hiding everything
  expect(screen.getByRole('status')).toHaveTextContent('No open assignments yet');
});

it('combines category, location, search, and status without hiding ongoing work', () => {
  render(<FreelancerDashboard assignments={tasks} freelancerId="me" />);

  fireEvent.click(screen.getByRole('button', { name: /add filter/i }));
  fireEvent.change(screen.getByLabelText('Filter 1 value'), { target: { value: 'Reporting/Writing' } });
  fireEvent.click(screen.getByRole('button', { name: /add filter/i }));
  fireEvent.change(screen.getByLabelText('Filter 2 value'), { target: { value: 'Central City Hall' } });
  fireEvent.click(statusButton('Open'));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search' }), { target: { value: 'Opportunity 0' } });
  expect(feed().getAllByRole('article')).toHaveLength(1);
  expect(feed().getByText('Opportunity 0')).toBeInTheDocument();
  expect(within(screen.getByRole('region', { name: 'In progress' })).getByText('My ongoing work')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Filter 2 value'), { target: { value: 'Remote' } });
  expect(screen.getByRole('status')).toHaveTextContent('No matching tasks');
  fireEvent.click(screen.getByRole('button', { name: /^Clear filters/ }));
  expect(screen.queryByLabelText('Filter 1 field')).not.toBeInTheDocument();
  expect(statusButton('All')).toHaveAttribute('aria-pressed', 'true');
  // with nothing filtered the Clear link goes away, as on Find talent
  expect(screen.queryByRole('button', { name: /^Clear filters/ })).not.toBeInTheDocument();
});

it('switches the feed to the table view and remembers the choice', () => {
  window.localStorage.clear();
  render(<FreelancerDashboard assignments={tasks} freelancerId="me" />);
  expect(screen.queryByRole('table')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'table' }));

  const table = screen.getByRole('table', { name: 'Assignments' });
  // 6 open, my invitation and my ongoing work, under one heading row
  expect(within(table).getAllByRole('row')).toHaveLength(9);
  for (const name of ['Status', 'Location', 'Compensation', 'Deadline', 'Your answer']) {
    expect(within(table).getByRole('columnheader', { name })).toBeInTheDocument();
  }
  // the editor's columns stay on the editor desk
  expect(within(table).queryByRole('columnheader', { name: 'Candidates' })).not.toBeInTheDocument();
  const invitation = within(table).getByRole('row', { name: /My invitation/ });
  expect(within(invitation).getByText('Invited')).toBeInTheDocument();
  expect(window.localStorage.getItem('feed-assignment-view')).toBe('"table"');

  fireEvent.click(screen.getByRole('button', { name: 'comfort' }));
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
  expect(feed().getAllByRole('article')).toHaveLength(8);
});

it('hides a declined invitation and lists it under Hidden', async () => {
  responses({ 'mine-invited': { kind: 'declined', at: '2026-01-02T00:00:00.000Z' } });
  render(<FreelancerDashboard assignments={tasks} freelancerId="me" />);

  await waitFor(() => expect(feed().queryByText('My invitation')).not.toBeInTheDocument());
  expect(screen.getByText('0 invitations')).toBeInTheDocument();

  fireEvent.click(statusButton('Hidden'));
  expect(feed().getByText('My invitation')).toBeInTheDocument();
  expect(feed().getByText('Hidden from your feed.')).toBeInTheDocument();
  expect(feed().getByRole('button', { name: 'Show again' })).toBeInTheDocument();
});

it('shows the invitation again when the editor edits it after the decline', async () => {
  const edited: DeskAssignment = { ...tasks[6], updatedAt: new Date('2026-02-01T00:00:00.000Z') };
  responses({ 'mine-invited': { kind: 'declined', at: '2026-01-02T00:00:00.000Z' } });
  render(<FreelancerDashboard assignments={[edited]} freelancerId="me" />);

  // the footer appears once the saved answers have loaded
  expect(await feed().findByRole('button', { name: 'Decline' })).toBeInTheDocument();
  expect(feed().getByText('My invitation')).toBeInTheDocument();
});

it('treats a decline as the answer only while it is the latest word', async () => {
  const stale: DeskAssignment = { ...tasks[6], updatedAt: new Date('2026-02-01T00:00:00.000Z') };
  responses({ 'mine-invited': { kind: 'declined', at: '2026-01-02T00:00:00.000Z' } });
  render(<FreelancerDashboard assignments={[stale]} freelancerId="me" />);

  expect(await feed().findByRole('button', { name: 'Decline' })).toBeInTheDocument();
  expect(feed().queryByRole('button', { name: 'Declined' })).not.toBeInTheDocument();
});
