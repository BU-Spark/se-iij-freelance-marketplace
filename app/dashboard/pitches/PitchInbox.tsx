'use client';

import { useEffect, useState } from 'react';
import SegmentedControl, { type SegmentOption } from '../components/SegmentedControl';
import PitchListItem from '../../components/PitchListItem/PitchListItem';
import ApplicationListItem from '../../components/ApplicationListItem/ApplicationListItem';
import PitchDetail from '../../components/PitchDetail/PitchDetail';
import ApplicationDetail from '../../components/ApplicationDetail/ApplicationDetail';
import PitchActions from '../../components/PitchActions/PitchActions';
import PitchChat from '../../components/PitchChat/PitchChat';
import type { Pitch, PitchFeedback, PitchStatus } from '../../types/dashboard.types';
import type { ApplicationReview, ApplicationStatus } from '../../types/applications.types';
import styles from './pitches.module.css';

/** The Applied tab lists applications; the rest narrow the pitches by review status */
type ReviewFilter = 'all' | 'applied' | PitchStatus;

const FILTERS: SegmentOption<ReviewFilter>[] = [
  { value: 'all', label: 'All' },
  { value: 'applied', label: 'Applied' },
  { value: 'new', label: 'New' },
  { value: 'reviewed', label: 'Reviewed' },
  { value: 'negotiating', label: 'Negotiating' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'declined', label: 'Declined' },
];

/** true if the pitch should show under this tab */
const matchesPitch = (p: Pitch, filter: ReviewFilter) =>
  filter === 'all' || (filter !== 'applied' && p.status === filter);

/** Applications show under Applied, under All, and under the status tab they carry */
const matchesApplication = (application: ApplicationReview, filter: ReviewFilter) =>
  filter === 'all' || filter === 'applied' || application.status === filter;

type ReviewRow =
  | { kind: 'pitch'; pitch: Pitch; at: Date }
  | { kind: 'application'; application: ApplicationReview; at: Date };

/** Which item is open on the right: a pitch or an assignment application */
type Selection = { kind: 'pitch'; id: string } | { kind: 'application'; id: string };

type PitchInboxProps = {
  pitches: Pitch[];
  /** applications to this editor's assignments, reviewed under the Applied tab */
  applications?: ApplicationReview[];
  /** The signed-in editor, so the chat can tell their messages apart */
  editorId?: string;
  /** opens one application on load, from a `?application=<id>` link */
  initialApplicationId?: string;
};

/** What a review sends: feedback carries the decision, a plain status just moves the item */
type ReviewUpdate = { status: PitchStatus } | { feedback: PitchFeedback };

export default function PitchInbox({
  pitches,
  applications: initialApplications = [],
  editorId,
  initialApplicationId,
}: PitchInboxProps) {
  // our own copy of the pitches, so a saved review can move them without a reload
  const [items, setItems] = useState(pitches);
  // applications keep their feedback on the row, so a saved decision updates them in place
  const [applications, setApplications] = useState(initialApplications);
  const [feedbackByPitch, setFeedbackByPitch] = useState<Record<string, PitchFeedback>>({});
  // a deep link opens straight on the application it names
  const linkedApplication = initialApplicationId
    ? initialApplications.find((application) => application.id === initialApplicationId)
    : undefined;
  const [filter, setFilter] = useState<ReviewFilter>(linkedApplication ? 'applied' : 'all');
  const [selection, setSelection] = useState<Selection | null>(() => {
    if (linkedApplication) return { kind: 'application', id: linkedApplication.id };
    if (pitches[0]) return { kind: 'pitch', id: pitches[0].id };
    return initialApplications[0] ? { kind: 'application', id: initialApplications[0].id } : null;
  });
  const [error, setError] = useState('');

  const selectedPitch = selection?.kind === 'pitch' ? items.find((pitch) => pitch.id === selection.id) : undefined;
  const selectedApplication =
    selection?.kind === 'application' ? applications.find((application) => application.id === selection.id) : undefined;

  const newCount = items.filter((p) => p.status === 'new').length;
  const newApplications = applications.filter((application) => application.status === 'new').length;
  const filterLabel = FILTERS.find((f) => f.value === filter)?.label.toLowerCase();

  /** Everything under one tab, newest first, whether it is a pitch or an application */
  const rowsFor = (next: ReviewFilter): ReviewRow[] => {
    const pitchRows: ReviewRow[] = items
      .filter((pitch) => matchesPitch(pitch, next))
      .map((pitch) => ({ kind: 'pitch', pitch, at: pitch.submittedAt }));
    const applicationRows: ReviewRow[] = applications
      .filter((application) => matchesApplication(application, next))
      .map((application) => ({ kind: 'application', application, at: application.submittedAt }));

    return [...pitchRows, ...applicationRows].sort((a, b) => b.at.getTime() - a.at.getTime());
  };

  const visible = rowsFor(filter);

  // switch tab and open the first item in it
  const changeFilter = (next: ReviewFilter) => {
    setFilter(next);
    const first = rowsFor(next)[0];
    setSelection(
      first
        ? first.kind === 'pitch'
          ? { kind: 'pitch', id: first.pitch.id }
          : { kind: 'application', id: first.application.id }
        : null
    );
  };

  // Save on the desk, then move the pitch on screen to the status the API reports.
  // Background changes (opening a pitch) stay quiet so a lagging request never shouts on screen.
  const savePitch = async (id: string, update: ReviewUpdate, { quiet = false } = {}) => {
    if (!quiet) setError('');
    try {
      const response = await fetch(`/api/pitches/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(update),
      });
      if (!response.ok) throw new Error(`The review could not be saved (${response.status}).`);

      const { status } = (await response.json()) as { status: PitchStatus };
      setItems((list) => list.map((p) => (p.id === id ? { ...p, status } : p)));
      if ('feedback' in update) setFeedbackByPitch((saved) => ({ ...saved, [id]: update.feedback }));
    } catch (cause) {
      console.error('Failed to save a pitch review.', cause);
      if (!quiet) setError('Your review could not be saved. Check your connection and try again.');
    }
  };

  /** Saves the editor's decision on an assignment application, then moves it in the list */
  const saveApplication = async (application: ApplicationReview, update: ReviewUpdate, { quiet = false } = {}) => {
    if (!quiet) setError('');
    try {
      const response = await fetch(
        `/api/assignments/${encodeURIComponent(application.assignmentId)}/applicants/${encodeURIComponent(
          application.freelancerId
        )}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(update),
        }
      );
      if (!response.ok) throw new Error(`The review could not be saved (${response.status}).`);

      const { status } = (await response.json()) as { status: ApplicationStatus };
      setApplications((list) =>
        list.map((item) =>
          item.id === application.id
            ? { ...item, status, ...('feedback' in update ? { feedback: update.feedback } : {}) }
            : item
        )
      );
    } catch (cause) {
      console.error('Failed to save an application review.', cause);
      if (!quiet) setError('Your review could not be saved. Check your connection and try again.');
    }
  };

  // Opening something the editor has not seen yet is what "reviewed" means: read, nothing decided.
  // A decision (negotiate / accept / decline) moves it on from there.
  useEffect(() => {
    if (selectedPitch?.status === 'new') {
      void savePitch(selectedPitch.id, { status: 'reviewed' }, { quiet: true });
    }
    if (selectedApplication?.status === 'new') {
      void saveApplication(selectedApplication, { status: 'reviewed' }, { quiet: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-run when the open item changes
  }, [selectedPitch?.id, selectedPitch?.status, selectedApplication?.id, selectedApplication?.status]);

  // A link that arrives while the inbox is already open switches to that application
  useEffect(() => {
    if (!initialApplicationId) return;
    const linked = applications.find((application) => application.id === initialApplicationId);
    if (!linked) return;
    setFilter('applied');
    setSelection({ kind: 'application', id: linked.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new link is the only reason to move
  }, [initialApplicationId]);

  return (
    <main className={styles.page}>
      {/* summary + status tabs */}
      <div className={styles.bar}>
        <p className={styles.summary}>
          <strong>{items.length} pitches</strong> on the desk
          {applications.length > 0 && <span> · {applications.length} applied</span>} ·{' '}
          <span className={styles.newCount}>{newCount + newApplications} new</span>
        </p>
        <SegmentedControl label="Filter pitches" options={FILTERS} value={filter} onChange={changeFilter} />
      </div>

      {error && (
        <p role="alert" className={styles.empty}>
          {error}
        </p>
      )}

      <div className={styles.layout}>
        <section aria-labelledby="inbox-heading">
          <h1 id="inbox-heading" className={styles.heading}>
            Inbox
          </h1>

          {visible.length === 0 ? (
            <p className={styles.empty}>
              {filter === 'applied'
                ? 'No applications yet.'
                : applications.length > 0
                  ? `No ${filterLabel} pitches or applications.`
                  : `No ${filterLabel} pitches.`}
            </p>
          ) : (
            <ul className={styles.list}>
              {visible.map((row) => (
                <li key={row.kind === 'pitch' ? `pitch:${row.pitch.id}` : `application:${row.application.id}`}>
                  {row.kind === 'pitch' ? (
                    <PitchListItem
                      pitch={row.pitch}
                      selected={selection?.kind === 'pitch' && selection.id === row.pitch.id}
                      onSelect={() => setSelection({ kind: 'pitch', id: row.pitch.id })}
                    />
                  ) : (
                    <ApplicationListItem
                      application={row.application}
                      selected={selection?.kind === 'application' && selection.id === row.application.id}
                      onSelect={() => setSelection({ kind: 'application', id: row.application.id })}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label={selectedApplication ? 'Application details' : 'Pitch details'} className={styles.detail}>
          {selectedPitch ? (
            <>
              <PitchDetail pitch={selectedPitch} showReport />
              <PitchActions
                key={selectedPitch.id}
                status={selectedPitch.status}
                freelancerName={selectedPitch.freelancer.name}
                savedFeedback={feedbackByPitch[selectedPitch.id]}
                onSubmitFeedback={(feedback) => void savePitch(selectedPitch.id, { feedback })}
              />
              {selectedPitch.status === 'accepted' && editorId && (
                <section className={styles.chat} aria-labelledby="pitch-chat-heading">
                  <h2 id="pitch-chat-heading" className={styles.chatTitle}>
                    Chat with {selectedPitch.freelancer.name}
                  </h2>
                  <PitchChat
                    key={selectedPitch.id}
                    pitchId={selectedPitch.id}
                    viewerId={editorId}
                    partnerLabel="Freelancer"
                  />
                </section>
              )}
            </>
          ) : selectedApplication ? (
            <>
              <ApplicationDetail application={selectedApplication} />
              <PitchActions
                key={selectedApplication.id}
                subject="application"
                status={selectedApplication.status}
                freelancerName={selectedApplication.name}
                savedFeedback={selectedApplication.feedback ?? undefined}
                onSubmitFeedback={(feedback) => void saveApplication(selectedApplication, { feedback })}
              />
            </>
          ) : (
            <p className={styles.empty}>Select a pitch or application to read it.</p>
          )}
        </section>
      </div>
    </main>
  );
}
