'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Application } from '../../types/applications.types';
import type { Assignment } from '../../types/assignments.types';
import { formatCompensation } from '../../utils/assignment.utils';
import ApplicationDialog, { formatDue } from './ApplicationDialog';
import { emptyDraft, toDraft, type ApplicationDraft } from './application.utils';
import styles from './ApplyPanel.module.css';
import { readJson, errorMessage } from '../../utils/api.utils';

type ApplyPanelProps = {
  assignment: Assignment;
  /** the application this freelancer already sent, if any */
  application?: Application | null;
};

// unsent changes survive closing the drawer, but not a page reload
const drafts = new Map<string, ApplicationDraft>();
/** the links from the last application, so they don't have to be pasted again */
let lastSamples: string[] = [];

/** The freelancer's apply bar, pinned to the bottom of the assignment drawer */
export default function ApplyPanel({ assignment, application = null }: ApplyPanelProps) {
  const { id, title } = assignment;
  const [sent, setSent] = useState(application);
  const [draft, setDraft] = useState(() => drafts.get(id));
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const current = draft ?? (sent ? toDraft(sent) : emptyDraft(lastSamples));
  const url = `/api/assignments/${encodeURIComponent(id)}/application`;

  const change = (next: ApplicationDraft) => {
    drafts.set(id, next);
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

  const send = async () => {
    if (busy) return;
    const body = await call(
      { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(current) },
      'Your application could not be sent. Please try again.'
    );
    if (!body?.application) return;

    lastSamples = current.samples.filter((sample) => sample.trim());
    drafts.delete(id);
    setSent(body.application);
    setDraft(undefined);
    setOpen(false);
  };

  const withdraw = async () => {
    if (busy) return;
    const body = await call({ method: 'DELETE' }, 'Your application could not be withdrawn. Please try again.');
    if (!body) return;

    // keep what they wrote as a draft, in case they apply again
    if (sent) change(toDraft(sent));
    setSent(null);
    setConfirming(false);
  };

  const pay = formatCompensation(assignment.compensation);
  const summary = [pay, assignment.deadline && `Due ${formatDue(assignment.deadline)}`].filter(Boolean).join(' · ');

  return (
    <section className={styles.bar} aria-label="Your application">
      <div className={styles.row}>
        <div className={styles.text} role="status">
          {confirming ? (
            <p className={styles.status}>Withdraw your application?</p>
          ) : sent ? (
            <>
              <p className={styles.applied}>✓ Applied {formatDue(new Date(sent.sentAt))}</p>
              {draft && <p className={styles.hint}>You have unsaved changes.</p>}
            </>
          ) : (
            <>
              <p className={styles.status}>{summary || 'Open to applications'}</p>
              {draft && <p className={styles.hint}>Draft saved</p>}
            </>
          )}
        </div>

        <div className={styles.actions}>
          {confirming ? (
            <>
              <button type="button" className={styles.secondary} onClick={() => setConfirming(false)}>
                Keep it
              </button>
              <button type="button" className={styles.danger} disabled={busy} onClick={() => void withdraw()}>
                Yes, withdraw
              </button>
            </>
          ) : sent ? (
            <>
              <button type="button" className={styles.link} onClick={() => setConfirming(true)}>
                Withdraw
              </button>
              <button type="button" className={styles.secondary} onClick={() => setOpen(true)}>
                View or edit
              </button>
            </>
          ) : (
            <>
              {/* a story idea that answers this assignment, sent as a pitch instead of an application */}
              <Link
                href={`/dashboard/freelancer/make-a-pitch?assignment=${encodeURIComponent(id)}`}
                className={styles.secondary}
              >
                Pitch on this
              </Link>
              <button
                type="button"
                className={styles.primary}
                aria-label={`${draft ? 'Continue application' : 'Apply'}: ${title}`}
                onClick={() => setOpen(true)}
              >
                {draft ? 'Continue application' : 'Apply'}
              </button>
            </>
          )}
        </div>
      </div>
      {error && !open && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      {open && (
        <ApplicationDialog
          assignment={assignment}
          draft={current}
          editing={Boolean(sent)}
          onChange={change}
          sending={busy}
          error={error}
          onSend={() => void send()}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}
