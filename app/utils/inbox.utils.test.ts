import { editorUpdates, freelancerUpdates, sortUpdates, type InboxPitch } from './inbox.utils';

const pitch = (status: InboxPitch['status'], id = 'p-1'): InboxPitch => ({
  id,
  slug: 'shadow-budget',
  status,
  freelancer: { id: 'f-1', name: 'Maria Lopez' },
  submittedAt: '2026-11-20T10:00:00.000Z',
});

describe('editorUpdates', () => {
  it('announces a received pitch, handled once the editor has opened it', () => {
    const [fresh, opened] = editorUpdates([pitch('new'), pitch('reviewed', 'p-2')]);

    expect(fresh.title).toBe('Maria Lopez sent you a pitch: “Shadow budget”');
    expect(fresh.href).toBe('/dashboard/pitches');
    expect(fresh.handled).toBe(false);
    expect(fresh.date).toEqual(new Date('2026-11-20T10:00:00.000Z'));
    expect(opened.handled).toBe(true);
  });
});

describe('freelancerUpdates', () => {
  it('lists editors who invited this person to their roster, handled once answered', () => {
    const [waiting, answered] = freelancerUpdates({
      savedBy: [
        { editorId: 'e-1', editorName: 'Sam Okafor', invitedAt: '2026-11-19', answered: false },
        { editorId: 'e-2', editorName: 'Jordan Reyes', invitedAt: '2026-11-18', answered: true },
      ],
    });

    expect(waiting.title).toBe('Sam Okafor saved you to their roster');
    expect(waiting.href).toBe('/dashboard/freelancer');
    expect(waiting.handled).toBe(false);
    expect(answered.handled).toBe(true);
  });
});

describe('sortUpdates', () => {
  it('puts unread first, then undated changes, then the newest', () => {
    const item = (key: string, unread: boolean, date?: string) => ({
      key,
      unread,
      kind: 'pitch' as const,
      title: key,
      href: '/',
      date: date ? new Date(date) : undefined,
    });

    const sorted = sortUpdates([
      item('read', false, '2026-11-25'),
      item('older', true, '2026-11-01'),
      item('newer', true, '2026-11-20'),
      item('undated', true),
    ]);

    expect(sorted.map(({ key }) => key)).toEqual(['undated', 'newer', 'older', 'read']);
  });
});
