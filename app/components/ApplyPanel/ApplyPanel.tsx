'use client';

import { useState } from 'react';
import type { Application } from '../../types/applications.types';
import type { Assignment } from '../../types/assignments.types';
import { formatCompensation } from '../../utils/assignment.utils';
import ApplicationDialog, { formatDue } from './ApplicationDialog';
import { useApplication } from './useApplication';
import styles from './ApplyPanel.module.css';

type ApplyPanelProps = {
  assignment: Assignment;
  /** the application this freelancer already sent, if any */
  application?: Application | null;
};

/** The freelancer's apply bar, pinned to the bottom of the assignment drawer */
export default function ApplyPanel({ assignment, application = null }: ApplyPanelProps) {
  const { title } = assignment;
  const { sent, draft, current, open, setOpen, busy, error, change, send, withdraw } = useApplication(
    assignment.id,
    application
  );
  const [confirming, setConfirming] = useState(false);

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
              <button
                type="button"
                className={styles.danger}
                disabled={busy}
                onClick={async () => {
                  if (await withdraw()) setConfirming(false);
                }}
              >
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
            <button
              type="button"
              className={styles.primary}
              aria-label={`${draft ? 'Continue application' : 'Apply'}: ${title}`}
              onClick={() => setOpen(true)}
            >
              {draft ? 'Continue application' : 'Apply'}
            </button>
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
