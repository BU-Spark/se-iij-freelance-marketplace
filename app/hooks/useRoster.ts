'use client';

import { useState } from 'react';
import { useToast } from '../components/Toast/ToastProvider';
import type { RosterMember } from '../types/dashboard.types';
import { readJson, errorMessage } from '../utils/api.utils';

type SavedRow = { freelancerId: string; invitedAt: string };
type ApiBody = { saved?: SavedRow[]; error?: string } | null;
type ContactBody = {
  contact?: { id: string; email: string; invitedAt: string; notified: boolean };
  error?: string;
} | null;

/*
 * Roster changes, shared by the roster and favorites pages. The list only changes once the roster
 * API confirms, so a failed request shows an error instead of a change that never happened.
 */
export function useRoster(initial: RosterMember[]) {
  const { showToast } = useToast();
  const [people, setPeople] = useState(initial);
  /** the id of the person with a request in flight */
  const [busyId, setBusyId] = useState<string | null>(null);

  /** Tells an account they were saved, or emails someone who has not joined yet */
  const notify = async (member: RosterMember) => {
    const failure = member.pendingEmail
      ? 'Could not send the invitation right now.'
      : 'Could not send the notification right now.';
    setBusyId(member.id);

    try {
      if (member.pendingEmail && member.email) {
        const response = await fetch('/api/roster/contacts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: member.email, notify: true }),
        });
        const body = (await readJson(response)) as ContactBody;

        if (!response.ok) {
          showToast(errorMessage(body, failure), 'error');
          return;
        }

        if (body?.contact?.notified !== true) {
          showToast(failure, 'error');
          return;
        }

        setPeople((list) =>
          list.map((item) => (item.id === member.id ? { ...item, notified: true, inviteStatus: 'pending' } : item))
        );
        showToast(`Invited ${member.email}`);
        return;
      }

      const response = await fetch('/api/roster/invites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ freelancerIds: [member.id], notify: true }),
      });
      const body = (await readJson(response)) as ApiBody;

      if (!response.ok) {
        showToast(errorMessage(body, failure), 'error');
        return;
      }

      // the API only returns rows it changed, so a missing one was already notified
      const row = body?.saved?.find((saved) => saved.freelancerId === member.id);
      if (!row) {
        showToast(`Nothing was sent. Refresh to see where ${member.name} stands.`, 'info');
        return;
      }

      setPeople((list) =>
        list.map((item) =>
          item.id === member.id ? { ...item, invitedAt: row.invitedAt, inviteStatus: 'pending', notified: true } : item
        )
      );
      showToast(`Notified ${member.name}`);
    } catch (error) {
      console.error('Could not send a notification.', error);
      showToast(failure, 'error');
    } finally {
      setBusyId(null);
    }
  };

  /** True once the server has taken them off the roster */
  const remove = async (member: RosterMember) => {
    const failure = 'Could not remove them from your roster right now.';
    setBusyId(member.id);

    try {
      const response = await fetch(
        member.pendingEmail ? `/api/roster/contacts/${member.id}` : `/api/roster/invites/${member.id}`,
        { method: 'DELETE' }
      );

      if (!response.ok) {
        const body = (await readJson(response)) as ApiBody;
        showToast(errorMessage(body, failure), 'error');
        return false;
      }

      setPeople((list) => list.filter((item) => item.id !== member.id));
      showToast(`Removed ${member.pendingEmail ? member.email : member.name} from your roster`);
      return true;
    } catch (error) {
      console.error('Could not remove the freelancer from the roster.', error);
      showToast(failure, 'error');
      return false;
    } finally {
      setBusyId(null);
    }
  };

  return { people, setPeople, busyId, notify, remove };
}
