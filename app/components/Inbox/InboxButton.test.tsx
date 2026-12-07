import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import InboxButton from './InboxButton';
import type { Inbox } from '../../hooks/useInbox';

const markRead = jest.fn();
const refresh = jest.fn();

const ITEMS: Inbox['items'] = [
  { key: 'a', kind: 'roster', title: 'Sam Okafor saved you to their roster', href: '#update', unread: true },
  { key: 'b', kind: 'pitch', title: 'Maria Lopez sent you a pitch', href: '#update', unread: false },
];

const inboxWith = (items: Inbox['items'], loading = false): Inbox => ({
  items,
  loading,
  unreadCount: items.filter((item) => item.unread).length,
  markRead,
  refresh,
});

const open = async (inbox = inboxWith(ITEMS)) => {
  render(<InboxButton inbox={inbox} />);
  await userEvent.click(screen.getByRole('button', { name: /open inbox/i }));
};

describe('InboxButton', () => {
  beforeEach(() => jest.clearAllMocks());

  it('says how many updates are unread', () => {
    render(<InboxButton inbox={inboxWith(ITEMS)} />);
    expect(screen.getByRole('button', { name: 'Open inbox, 1 unread' })).toBeInTheDocument();
  });

  it('checks for new updates when it opens', async () => {
    await open();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('lists the updates and can narrow them to unread ones', async () => {
    await open();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);

    await userEvent.click(screen.getByRole('button', { name: 'Unread 1' }));

    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByRole('link', { name: /sam okafor saved you to their roster/i })).toBeInTheDocument();
  });

  it('marks every unread update read at once', async () => {
    await open();
    await userEvent.click(screen.getByRole('button', { name: 'Mark all read' }));

    expect(markRead).toHaveBeenCalledWith(['a']);
  });

  it('marks an opened update read and closes the panel', async () => {
    await open();
    await userEvent.click(screen.getByRole('link', { name: /sam okafor saved you to their roster/i }));

    expect(markRead).toHaveBeenCalledWith(['a']);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says when there is nothing to read', async () => {
    await open(inboxWith([]));
    expect(screen.getByText('You’re all caught up.')).toBeInTheDocument();
  });

  it('says when updates are still loading', async () => {
    await open(inboxWith([], true));
    expect(screen.getByText('Loading updates…')).toBeInTheDocument();
  });
});
