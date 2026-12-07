'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Applicant } from '../../types/applications.types';
import { applicationReviewHref } from '../../utils/application.utils';
import { timeAgo } from '../../utils/dashboard.utils';
import AnswerPanel from '../AnswerPanel/AnswerPanel';
import PitchStatusPill from '../PitchStatusPill/PitchStatusPill';
import styles from './ApplicantList.module.css';

const KIND_LABEL: Record<Applicant['kind'], string> = {
  applied: 'Applied',
  negotiating: 'Wants changes',
  declined: 'Declined',
};

/** Who responded, shown to the editor under the assignment they posted */
export default function ApplicantList({ assignmentId }: { assignmentId: string }) {
  const [applicants, setApplicants] = useState<Applicant[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setApplicants(null);
    setFailed(false);

    const load = async () => {
      try {
        const response = await fetch(`/api/assignments/${encodeURIComponent(assignmentId)}/applicants`, {
          cache: 'no-store',
        });
        if (!response.ok) throw new Error(`Responses failed to load (${response.status}).`);
        const body = (await response.json()) as { applicants?: Applicant[] };
        if (!cancelled) setApplicants(body.applicants ?? []);
      } catch (cause) {
        console.error('Failed to load responses.', cause);
        if (!cancelled) setFailed(true);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [assignmentId]);

  return (
    <section className={styles.section} aria-labelledby="applicants-heading">
      <h3 id="applicants-heading" className={styles.heading}>
        Responses{applicants?.length ? ` (${applicants.length})` : ''}
      </h3>

      {failed ? (
        <p role="alert" className={styles.muted}>
          Responses could not be loaded.
        </p>
      ) : !applicants ? (
        <p className={styles.muted}>Loading responses…</p>
      ) : applicants.length === 0 ? (
        <p className={styles.muted}>Nobody has responded yet.</p>
      ) : (
        <ul className={styles.list}>
          {applicants.map((person) => {
            const body = (
              <>
                <p className={styles.who}>
                  <strong>{person.name}</strong>
                  <span className={styles.meta}>
                    {person.kind === 'applied' && person.status && <PitchStatusPill status={person.status} />}
                    <span className={styles.muted}>
                      {KIND_LABEL[person.kind]} · {timeAgo(new Date(person.at))}
                    </span>
                  </span>
                </p>
                {person.kind === 'declined'
                  ? (person.reasons.length > 0 || person.note) && (
                      <AnswerPanel title="Why they passed" reasons={person.reasons} text={person.note} />
                    )
                  : person.note && <p className={styles.text}>{person.note}</p>}
                {person.proposal && <AnswerPanel title="Proposed changes" text={person.proposal} />}
                {person.kind === 'applied' && (
                  <p className={styles.muted}>
                    {person.rate ? `Proposed rate: ${person.rate}` : 'Accepts the listed pay'}
                  </p>
                )}
                {person.samples.map((sample) => (
                  <a key={sample} className={styles.link} href={sample} target="_blank" rel="noopener noreferrer">
                    {sample}
                  </a>
                ))}
              </>
            );

            return (
              <li key={`${person.freelancerId}-${person.kind}`} className={styles.item}>
                {person.kind === 'applied' ? (
                  // the application is reviewed in the Pitches inbox, so the row opens it there
                  <Link className={styles.review} href={applicationReviewHref(assignmentId, person.freelancerId)}>
                    {body}
                    <span className={styles.open}>Review application →</span>
                  </Link>
                ) : (
                  body
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
