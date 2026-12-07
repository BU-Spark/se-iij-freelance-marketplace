'use client';
import { useState } from 'react';
import type { AssignmentResponse, AssignmentResponseInput } from '../../../types/assignments.types';
import type { ResponseResult } from '../../../hooks/useAssignmentResponses';
import { useToast } from '../../../components/Toast/ToastProvider';
import AnswerPanel from '../../../components/AnswerPanel/AnswerPanel';
import { NegotiateDialog } from '../../../components/ResponseDialogs/ResponseDialogs';
import styles from './TaskResponse.module.css';

export type TaskResponseProps = {
  title: string;
  response?: AssignmentResponse;
  respond: (input: AssignmentResponseInput) => Promise<ResponseResult>;
  withdraw: () => Promise<ResponseResult>;
  /** Declining is only offered on an invitation, never on an open call */
  canDecline?: boolean;
  /** true while the card is shown under the Hidden filter */
  hidden?: boolean;
};

const MESSAGE: Record<AssignmentResponse['kind'] | 'none', string> = {
  none: 'Signal interest to be considered.',
  interested: "You've signaled interest. The editor will follow up.",
  negotiating: 'Your proposed changes are with the editor.',
  declined: 'You passed on this assignment.',
};

/**
 * Decline / Negotiate / I'm interested on a task card. Declining an invitation quietly hides the
 * card from the feed; the toast takes it back and the Hidden filter can restore it later. Open
 * calls have no Decline, because there is no invitation to answer.
 */
export function TaskResponse({
  title,
  response,
  respond,
  withdraw,
  canDecline = false,
  hidden = false,
}: TaskResponseProps) {
  const [dialog, setDialog] = useState<'negotiate' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();
  const kind = response?.kind;

  const run = async (action: () => Promise<ResponseResult>) => {
    setBusy(true);
    setError(null);
    const result = await action();
    setBusy(false);
    if (!result.ok) setError(result.error);
    else if (dialog) setDialog(null);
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

  return (
    <>
      <div className={styles.response}>
        <div className={styles.row}>
          <p className={styles.message}>{MESSAGE[kind ?? 'none']}</p>
          <div className={styles.buttons}>
            {canDecline && (
              <button
                type="button"
                className={kind === 'declined' ? styles.selected : styles.secondary}
                disabled={busy}
                onClick={() => void decline()}
              >
                {kind === 'declined' ? 'Declined' : 'Decline'}
              </button>
            )}
            <button
              type="button"
              className={kind === 'negotiating' ? styles.selected : styles.secondary}
              disabled={busy}
              onClick={() => setDialog('negotiate')}
            >
              {kind === 'negotiating' ? 'Negotiating…' : 'Negotiate'}
            </button>
            <button
              type="button"
              className={kind === 'interested' ? styles.selected : styles.primary}
              disabled={busy}
              aria-pressed={kind === 'interested'}
              onClick={() => run(kind === 'interested' ? withdraw : () => respond({ kind: 'interested' }))}
            >
              {kind === 'interested' ? 'Interested ✓' : "I'm interested"}
            </button>
          </div>
        </div>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        {response?.kind === 'negotiating' && <AnswerPanel title="Proposed changes sent" text={response.proposal} />}
      </div>
      {/* outside .response: its z-index would trap the popup under the buttons of the cards below */}
      {dialog === 'negotiate' && (
        <NegotiateDialog
          assignmentTitle={title}
          onClose={() => setDialog(null)}
          onSend={(proposal) => run(() => respond({ kind: 'negotiating', proposal }))}
        />
      )}
    </>
  );
}
