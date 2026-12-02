import Link from 'next/link';
import { PitchComposer } from '../../../components/PitchForm';
import FreelancerPage from '../page';
import { loadAssignmentView } from '../../assignments/loadAssignmentView';
import styles from './makeAPitch.module.css';

// The freelancer desk shows behind the drawer, and it reads fresh data on every visit
export const dynamic = 'force-dynamic';

const CLOSE_HREF = '/dashboard/freelancer';

type MakePitchPageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

export default async function MakePitchPage({ searchParams }: MakePitchPageProps) {
  // "Pitch on this" on an assignment lands here with ?assignment=<id>, which the composer preselects
  const assignmentId = (await searchParams)?.assignment;
  let initialAssignment: { id: string; title: string } | null = null;
  try {
    const view = await loadAssignmentView(typeof assignmentId === 'string' ? assignmentId : undefined);
    if (view?.assignment.status === 'open')
      initialAssignment = { id: view.assignment.id, title: view.assignment.title };
  } catch (error) {
    console.error('Failed to load the assignment for the pitch.', error);
  }

  return (
    <>
      {/* keep the desk visible behind the drawer instead of an empty page */}
      <FreelancerPage />
      <Link href={CLOSE_HREF} className={styles.backdrop} aria-label="Close make a pitch" tabIndex={-1} />
      <section className={styles.panel} role="dialog" aria-modal="true" aria-labelledby="make-pitch-title">
        <header className={styles.head}>
          <div>
            <h1 id="make-pitch-title" className={styles.title}>
              Make a pitch
            </h1>
          </div>
          <Link href={CLOSE_HREF} className={styles.close} aria-label="Close">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </Link>
        </header>
        <div className={styles.body}>
          <p className={styles.note}>
            Drafts are saved in this browser until you send them. Collaborator invitations are not connected yet.
          </p>
          <PitchComposer initialAssignment={initialAssignment} />
        </div>
      </section>
    </>
  );
}
