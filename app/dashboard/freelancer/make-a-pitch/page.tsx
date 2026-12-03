import Link from 'next/link';
import { auth } from '@clerk/nextjs/server';
import { PitchComposer } from '../../../components/PitchForm';
import { revisionDraft } from '../../../components/PitchForm/pitchForm.utils';
import { getPitch, loadPitchViewer, toPitch } from '../../../../lib/pitches';
import { getAccount } from '../../../../lib/accounts';
import FreelancerPage from '../page';
import { loadAssignmentView } from '../../assignments/loadAssignmentView';
import styles from './makeAPitch.module.css';

// The freelancer desk shows behind the drawer, and it reads fresh data on every visit
export const dynamic = 'force-dynamic';

const CLOSE_HREF = '/dashboard/freelancer';

/**
 * "Revise and pitch again" lands here with ?revise=<pitch id>. Only the freelancer who sent it, and only
 * after the editor asked for a revision; anything else opens the usual empty composer.
 */
async function loadRevision(pitchId: string | string[] | undefined) {
  if (typeof pitchId !== 'string') return null;
  try {
    const { userId } = await auth();
    const [viewer, pitch] = await Promise.all([userId ? loadPitchViewer(userId) : null, getPitch(pitchId)]);
    if (!viewer || !pitch || pitch.freelancer_user_id !== viewer.userId) return null;
    if (pitch.feedback?.decision !== 'revision_requested') return null;
    const editor = await getAccount(pitch.target_editor_user_id);
    return { pitchId: pitch.id, draft: revisionDraft(toPitch(pitch), editor?.email ?? '') };
  } catch (error) {
    console.error('Failed to load the pitch to revise.', error);
    return null;
  }
}

type MakePitchPageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

export default async function MakePitchPage({ searchParams }: MakePitchPageProps) {
  // "Pitch on this" on an assignment lands here with ?assignment=<id>, which the composer preselects
  const params = await searchParams;
  const assignmentId = params?.assignment;
  const revision = await loadRevision(params?.revise);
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
              {revision ? 'Revise your pitch' : 'Make a pitch'}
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
          {revision && (
            <p className={styles.note}>
              Your last pitch is filled in below. Work in the editor&apos;s feedback, then send it as a new pitch.
            </p>
          )}
          <p className={styles.note}>
            Drafts are saved in this browser until you send them. Collaborator invitations are not connected yet.
          </p>
          <PitchComposer initialAssignment={initialAssignment} revision={revision} />
        </div>
      </section>
    </>
  );
}
