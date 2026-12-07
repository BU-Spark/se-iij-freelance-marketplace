import Avatar from '../Avatar/Avatar';
import PitchStatusPill from '../PitchStatusPill/PitchStatusPill';
import type { ApplicationReview } from '../../types/applications.types';
import { categoryColor } from '../../utils/category.utils';
import { formatDeadline, timeAgo } from '../../utils/dashboard.utils';
import styles from './ApplicationDetail.module.css';

type ApplicationDetailProps = {
  application: ApplicationReview;
};

/** The application an editor is reviewing, beside the list in the Pitches inbox */
export default function ApplicationDetail({ application }: ApplicationDetailProps) {
  return (
    <article className={styles.detail}>
      <header className={styles.head}>
        <div className={styles.tags}>
          <span className={styles.category}>
            <span
              className={styles.dot}
              style={{ background: categoryColor(application.category) }}
              aria-hidden="true"
            />
            {application.category || 'Assignment'}
          </span>
          <span className={styles.tag}>Application</span>
          <PitchStatusPill status={application.status} size="large" />
        </div>

        <h2 className={styles.title}>{application.assignmentTitle}</h2>

        <div className={styles.by}>
          <Avatar name={application.name} size={40} />
          <div>
            <p className={styles.name}>{application.name}</p>
            <p className={styles.when}>Applied {timeAgo(application.submittedAt)}</p>
          </div>
        </div>
      </header>

      <dl className={styles.facts}>
        <div>
          <dt>Location</dt>
          <dd>{application.location || 'Not specified'}</dd>
        </div>
        <div>
          <dt>Compensation</dt>
          <dd>{application.compensation || 'Not specified'}</dd>
        </div>
        <div>
          <dt>Deadline</dt>
          <dd>{application.deadline ? formatDeadline(application.deadline) : 'Not specified'}</dd>
        </div>
        <div>
          <dt>Proposed rate</dt>
          <dd>{application.rate || 'Accepts the listed pay'}</dd>
        </div>
      </dl>

      <section aria-labelledby="application-note">
        <h3 id="application-note" className={styles.sectionTitle}>
          Note
        </h3>
        <p className={styles.note}>{application.note || 'No note.'}</p>
      </section>

      <section aria-labelledby="application-samples">
        <h3 id="application-samples" className={styles.sectionTitle}>
          Work samples
        </h3>
        {application.samples.length === 0 ? (
          <p className={styles.muted}>None added.</p>
        ) : (
          <ul className={styles.samples}>
            {application.samples.map((sample) => (
              <li key={sample}>
                <a className={styles.link} href={sample} target="_blank" rel="noopener noreferrer">
                  {sample}
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}
