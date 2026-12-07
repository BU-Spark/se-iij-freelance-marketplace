import { getActingUserId } from '../../../lib/viewAs';
import type { Pitch } from '../../types/dashboard.types';
import type { ApplicationReview } from '../../types/applications.types';
import { listPitchesForEditor, loadPitchViewer } from '../../../lib/pitches';
import { listApplicationReviews } from '../../../lib/applications';
import { requireWorkspace } from '../../../lib/workspace';
import PitchInbox from './PitchInbox';
import styles from './pitches.module.css';

// A review changes what this inbox shows, so the page is never served from a cache
export const dynamic = 'force-dynamic';

type PitchesPageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

export default async function PitchesPage({ searchParams }: PitchesPageProps) {
  // The pitch inbox belongs to the editor desk
  await requireWorkspace('editor');

  // The pitches this editor received; a failed load shows an empty inbox rather than crashing
  let pitches: Pitch[] = [];
  let applications: ApplicationReview[] = [];
  let editorId: string | undefined;
  try {
    const userId = await getActingUserId();
    const viewer = userId ? await loadPitchViewer(userId) : null;
    editorId = viewer?.userId;
    pitches = viewer ? await listPitchesForEditor(viewer.userId) : [];
  } catch (error) {
    console.error('Failed to load the pitch inbox.', error);
  }

  // Applications have their own read, so a stale table never hides the pitches
  try {
    if (editorId) applications = await listApplicationReviews(editorId);
  } catch (error) {
    console.error('Failed to load assignment applications.', error);
  }

  // A link from an assignment's Responses list opens that application for review
  const requested = (await searchParams)?.application;
  const initialApplicationId = typeof requested === 'string' ? requested : undefined;

  return (
    <div className={styles.shell}>
      <PitchInbox
        pitches={pitches}
        applications={applications}
        editorId={editorId}
        initialApplicationId={initialApplicationId}
      />
    </div>
  );
}
