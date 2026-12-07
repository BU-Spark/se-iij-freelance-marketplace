'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Application } from '../../types/applications.types';
import { emptyDraft, toDraft, type ApplicationDraft } from './application.utils';
import { readJson, errorMessage } from '../../utils/api.utils';

// unsent changes survive closing the form, but not a page reload
const drafts = new Map<string, ApplicationDraft>();
/** the links from the last application, so they don't have to be pasted again */
let lastSamples: string[] = [];

/**
 * One freelancer's application to one assignment: the draft, sending it, and taking it back.
 * Shared by the drawer's apply bar and the Apply button on a task card.
 */
export function useApplication(assignmentId: string, application: Application | null = null) {
  const router = useRouter();
  const [sent, setSent] = useState(application);
  const [draft, setDraft] = useState(() => drafts.get(assignmentId));
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // follow the page when it reloads the application, e.g. after it was withdrawn in the drawer
  const [given, setGiven] = useState(application);
  if (application?.sentAt !== given?.sentAt) {
    setGiven(application);
    setSent(application);
  }

  const current = draft ?? (sent ? toDraft(sent) : emptyDraft(lastSamples));
  const url = `/api/assignments/${encodeURIComponent(assignmentId)}/application`;

  const change = (next: ApplicationDraft) => {
    drafts.set(assignmentId, next);
    setDraft(next);
    setError('');
  };

  /** One request at a time; a failure keeps what was typed and says why */
  const call = async (init: RequestInit, fallback: string) => {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(url, init);
      const body = (await readJson(response)) as { application?: Application; error?: string } | null;
      if (!response.ok) throw new Error(errorMessage(body, fallback));
      return body ?? {};
    } catch (cause) {
      console.error(fallback, cause);
      setError(cause instanceof Error && !(cause instanceof TypeError) ? cause.message : fallback);
      return null;
    } finally {
      setBusy(false);
    }
  };

  /** Resolves true once the application is saved */
  const send = async () => {
    if (busy) return false;
    const body = await call(
      { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(current) },
      'Your application could not be sent. Please try again.'
    );
    if (!body?.application) return false;

    lastSamples = current.samples.filter((sample) => sample.trim());
    drafts.delete(assignmentId);
    setSent(body.application);
    setDraft(undefined);
    setOpen(false);
    // the card and the drawer each read the application from the page, so both pick up the change
    router.refresh();
    return true;
  };

  /** Resolves true once the application is withdrawn */
  const withdraw = async () => {
    if (busy) return false;
    const body = await call({ method: 'DELETE' }, 'Your application could not be withdrawn. Please try again.');
    if (!body) return false;

    // keep what they wrote as a draft, in case they apply again
    if (sent) change(toDraft(sent));
    setSent(null);
    router.refresh();
    return true;
  };

  return { sent, draft, current, open, setOpen, busy, error, change, send, withdraw };
}
