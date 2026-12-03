'use client';

import { useEffect, useState } from 'react';
import type { Applicant } from '../../types/applications.types';
import { timeAgo } from '../../utils/dashboard.utils';
import styles from './ApplicantList.module.css';

const KIND_LABEL: Record<Applicant['kind'], string> = {
  applied: 'Applied',
  interested: 'Interested',
  negotiating: 'Wants changes',
};

/** Who put themselves forward, shown to the editor under the assignment they posted */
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
        if (!response.ok) throw new Error(`Applicants failed to load (${response.status}).`);
        const body = (await response.json()) as { applicants?: Applicant[] };
        if (!cancelled) setApplicants(body.applicants ?? []);
      } catch (cause) {
        console.error('Failed to load applicants.', cause);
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
        Applicants{applicants?.length ? ` (${applicants.length})` : ''}
      </h3>

      {failed ? (
        <p role="alert" className={styles.muted}>
          Applicants could not be loaded.
        </p>
      ) : !applicants ? (
        <p className={styles.muted}>Loading applicants…</p>
      ) : applicants.length === 0 ? (
        <p className={styles.muted}>Nobody has applied yet.</p>
      ) : (
        <ul className={styles.list}>
          {applicants.map((person) => (
            <li key={`${person.freelancerId}-${person.kind}`} className={styles.item}>
              <p className={styles.who}>
                <strong>{person.name}</strong>
                <span className={styles.muted}>
                  {KIND_LABEL[person.kind]} · {timeAgo(new Date(person.at))}
                </span>
              </p>
              {person.note && <p className={styles.text}>{person.note}</p>}
              {person.proposal && <p className={styles.text}>{person.proposal}</p>}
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
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
