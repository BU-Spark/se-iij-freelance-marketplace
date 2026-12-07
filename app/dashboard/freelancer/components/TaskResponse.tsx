'use client';
import { useState } from 'react';
import type { Application } from '../../../types/applications.types';
import type { AssignmentResponse, AssignmentResponseInput } from '../../../types/assignments.types';
import type { ResponseResult } from '../../../hooks/useAssignmentResponses';
import { useToast } from '../../../components/Toast/ToastProvider';
import ApplicationDialog, { formatDue, type ApplyingTo } from '../../../components/ApplyPanel/ApplicationDialog';
import { useApplication } from '../../../components/ApplyPanel/useApplication';
import styles from './TaskResponse.module.css';

export type TaskResponseProps = {
  assignment: ApplyingTo & { id: string };
  /** the application this freelancer already sent, if any */
  application?: Application | null;
  response?: AssignmentResponse;
  respond: (input: AssignmentResponseInput) => Promise<ResponseResult>;
  withdraw: () => Promise<ResponseResult>;
  /** Declining is only offered on an invitation, never on an open call */
  canDecline?: boolean;
  /** true while the card is shown under the Hidden filter */
  hidden?: boolean;
};

/**
 * How a freelancer answers a task card. Both open calls and invitations take a full application,
 * opened straight from the card. An invitation can also be declined: that quietly hides the card
 * from the feed, the toast takes it back, and the Hidden filter can restore it later.
 */
export function TaskResponse({
  assignment,
  application = null,
  response,
  respond,
  withdraw,
  canDecline = false,
  hidden = false,
}: TaskResponseProps) {
  const { title } = assignment;
  const apply = useApplication(assignment.id, application);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();
  const declined = response?.kind === 'declined';

  const run = async (action: () => Promise<ResponseResult>) => {
    setBusy(true);
    setError(null);
    const result = await action();
    setBusy(false);
    if (!result.ok) setError(result.error);
    return result;
  };

  /** Puts a hidden assignment back, reporting a failed attempt */
  const restore = async () => {
    const result = await run(withdraw);
    if (!result.ok) showToast(result.error, 'error');
  };

  /** Undo runs from the toast, after this card has already left the feed */
  const undo = async () => {
    const result = await withdraw();
    if (!result.ok) showToast(result.error, 'error');
  };

  /** No dialog: declining just hides the invitation, with an undo in the toast */
  const decline = async () => {
    const result = await run(() => respond({ kind: 'declined' }));
    if (result.ok) {
      showToast(`Hid “${title}” from your feed`, 'info', {
        label: 'Undo',
        onClick: () => void undo(),
      });
    }
  };

  if (hidden) {
    return (
      <div className={styles.response}>
        <div className={styles.row}>
          <p className={styles.message}>Hidden from your feed.</p>
          <div className={styles.buttons}>
            <button type="button" className={styles.primary} disabled={busy} onClick={() => void restore()}>
              Show again
            </button>
          </div>
        </div>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </div>
    );
  }

  // an invitation keeps the normal application flow, with a decline that only hides the card
  const invited = canDecline;
  const message = apply.sent
    ? `✓ Applied ${formatDue(new Date(apply.sent.sentAt))}`
    : apply.draft
      ? 'Draft saved. Finish your application to be considered.'
      : invited
        ? 'You were invited to this assignment. Apply to be considered.'
        : 'Apply to be considered.';

  const problem = error ?? (!apply.open && apply.error);

  return (
    <>
      <div className={styles.response}>
        <div className={styles.row}>
          <p className={apply.sent ? styles.applied : styles.message}>{message}</p>
          <div className={styles.buttons}>
            {invited && (
              <button
                type="button"
                className={declined ? styles.selected : styles.secondary}
                disabled={busy}
                onClick={() => void decline()}
              >
                {declined ? 'Declined' : 'Decline'}
              </button>
            )}
            <button
              type="button"
              className={apply.sent ? styles.secondary : styles.primary}
              aria-label={`${apply.sent ? 'View or edit application' : apply.draft ? 'Continue application' : 'Apply'}: ${title}`}
              onClick={() => apply.setOpen(true)}
            >
              {apply.sent ? 'View or edit' : apply.draft ? 'Continue application' : 'Apply'}
            </button>
          </div>
        </div>
        {problem && (
          <p role="alert" className={styles.error}>
            {problem}
          </p>
        )}
      </div>
      {/* outside .response: its z-index would trap the popup under the buttons of the cards below */}
      {apply.open && (
        <ApplicationDialog
          assignment={assignment}
          draft={apply.current}
          editing={Boolean(apply.sent)}
          onChange={apply.change}
          sending={apply.busy}
          error={apply.error}
          onSend={() => void apply.send()}
          onClose={() => apply.setOpen(false)}
        />
      )}
    </>
  );
}
