'use client';

import { useId, useState } from 'react';
import Modal from '../Modal/Modal';
import styles from './ResponseDialogs.module.css';

type NegotiateDialogProps = {
  assignmentTitle: string;
  onSend: (proposal: string) => void;
  onClose: () => void;
};

/** "Propose changes": the terms the freelancer would take the work on */
export function NegotiateDialog({ assignmentTitle, onSend, onClose }: NegotiateDialogProps) {
  const [proposal, setProposal] = useState('');
  const [showError, setShowError] = useState(false);
  const proposalId = useId();

  const send = () => {
    if (!proposal.trim()) {
      setShowError(true);
      return;
    }
    onSend(proposal.trim());
  };

  return (
    <Modal
      title="Propose changes"
      subtitle={assignmentTitle}
      onClose={onClose}
      footer={
        <div className={styles.actions}>
          <button type="button" className={styles.secondary} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={styles.primary} onClick={send}>
            Send proposal
          </button>
        </div>
      }
    >
      <div className={styles.body}>
        <label htmlFor={proposalId} className={styles.label}>
          Proposed changes
        </label>
        <textarea
          id={proposalId}
          className={styles.textarea}
          rows={4}
          value={proposal}
          placeholder="e.g. $1.30/word instead of $1.10, deadline pushed one week, add a photo budget."
          onChange={(e) => setProposal(e.target.value)}
        />
        {showError && !proposal.trim() && (
          <p role="alert" className={styles.error}>
            Describe the specific changes you&apos;d like on this assignment.
          </p>
        )}
      </div>
    </Modal>
  );
}
