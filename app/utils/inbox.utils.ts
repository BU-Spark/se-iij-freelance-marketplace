import type { Pitch } from '../types/dashboard.types';
import type { InboxItem, InboxSources } from '../types/inbox.types';
import { pitchHeading } from './pitch.utils';

/** A pitch as `/api/pitches` sends it, with the date still a string */
export type InboxPitch = Pick<Pitch, 'id' | 'slug' | 'status' | 'freelancer'> & { submittedAt: string };

/** An editor hears about the pitches sent to them, and nothing else */
export function editorUpdates(pitches: InboxPitch[]): InboxItem[] {
  return pitches.map(
    (pitch): InboxItem => ({
      key: `pitch:${pitch.id}:received`,
      kind: 'pitch',
      title: `${pitch.freelancer.name} sent you a pitch: “${pitchHeading(pitch.slug)}”`,
      href: '/dashboard/pitches',
      date: new Date(pitch.submittedAt),
      handled: pitch.status !== 'new',
    })
  );
}

/** A freelancer hears about editors who invited them to their roster, and nothing else */
export function freelancerUpdates({ savedBy }: InboxSources): InboxItem[] {
  return savedBy.map(
    (save): InboxItem => ({
      key: `saved:${save.editorId}:${save.invitedAt}`,
      kind: 'roster',
      title: `${save.editorName} saved you to their roster`,
      href: '/dashboard/freelancer',
      date: new Date(save.invitedAt),
      handled: save.answered,
    })
  );
}

/** Unread first, then newest; undated changes go ahead of dated ones */
export function sortUpdates<T extends InboxItem & { unread: boolean }>(items: T[]): T[] {
  const when = (item: T) => item.date?.getTime() ?? Number.MAX_SAFE_INTEGER;
  return [...items].sort((a, b) => Number(b.unread) - Number(a.unread) || when(b) - when(a));
}
