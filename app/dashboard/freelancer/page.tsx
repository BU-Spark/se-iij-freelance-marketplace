import { getActingUserId } from '../../../lib/viewAs';
import { listInvitesForFreelancer, type RosterInvite } from '../../../lib/roster';
import { getApplication, listApplicationsBy } from '../../../lib/applications';
import { listFreelancerAssignments, loadAssignmentViewer } from '../../../lib/assignments';
import type { Application } from '../../types/applications.types';
import type { DeskAssignment } from '../../types/dashboard.types';
import { formatDeskDate, toDeskAssignment } from '../../utils/dashboard.utils';
import ApplyPanel from '../../components/ApplyPanel/ApplyPanel';
import AssignmentDrawer from '../../components/AssignmentDrawer/AssignmentDrawer';
import { loadAssignmentView, type AssignmentView } from '../assignments/loadAssignmentView';
import FreelancerDashboard from './FreelancerDashboard';
import RosterInvites from './RosterInvites';
import styles from './freelancer.module.css';

// A notification sent a moment ago has to show up on the next visit
export const dynamic = 'force-dynamic';

type FreelancerPageProps = { searchParams?: Promise<Record<string, string | string[] | undefined>> };

export default async function FreelancerPage({ searchParams }: FreelancerPageProps) {
  const userId = await getActingUserId();

  let invites: RosterInvite[] = [];
  try {
    if (userId) invites = await listInvitesForFreelancer(userId);
  } catch (error) {
    console.error('Failed to load saved-by notifications.', error);
  }

  // What editors have actually posted
  let assignments: DeskAssignment[] = [];
  let freelancerId = '';
  try {
    const viewer = userId ? await loadAssignmentViewer(userId) : null;
    freelancerId = viewer?.userId ?? '';
    // Everyone's open work except their own, plus the invite-only posts this freelancer was invited
    // to. Not scoped to the viewer the way the editor desk is, so someone who both edits and
    // freelances still sees other newsrooms.
    assignments = (await listFreelancerAssignments(freelancerId))
      .filter((assignment) => assignment.createdByUserId !== freelancerId)
      .map(toDeskAssignment);
  } catch (error) {
    console.error('Failed to load assignments for the freelancer.', error);
  }

  // which of them this freelancer already applied to, so each card shows Applied instead of Apply
  let applications: Record<string, Application> = {};
  try {
    if (freelancerId) applications = await listApplicationsBy(freelancerId);
  } catch (error) {
    console.error("Failed to load the freelancer's applications.", error);
  }

  // Clicking an assignment opens it in a drawer over the dashboard at ?assignment=<id>
  const openId = (await searchParams)?.assignment;
  let opened: AssignmentView | null = null;
  try {
    opened = await loadAssignmentView(typeof openId === 'string' ? openId : undefined);
  } catch (error) {
    console.error('Failed to load the assignment for the drawer.', error);
  }

  // Only open work posted by someone else can be applied to
  const applyingTo = opened && !opened.canEdit && opened.assignment.status === 'open' ? opened.assignment : null;
  let application: Application | null = null;
  try {
    if (applyingTo) application = await getApplication(applyingTo.id, freelancerId);
  } catch (error) {
    console.error('Failed to load the application for this assignment.', error);
  }

  return (
    // Same frame as the editor desk: status bar under the header, then two columns (see FreelancerDashboard)
    <main className={styles.main}>
      {/* declined notifications are left out: the editor sees the answer on their roster */}
      <FreelancerDashboard
        assignments={assignments}
        applications={applications}
        freelancerId={freelancerId}
        dateLabel={formatDeskDate(new Date())}
      >
        <RosterInvites invites={invites.filter((invite) => invite.status !== 'declined')} />
      </FreelancerDashboard>
      {/* freelancers only read and report here: editing and deleting stay on the editor desk */}
      {opened && (
        <AssignmentDrawer
          assignment={opened.assignment}
          canEdit={false}
          canReport
          showOrganization
          closeHref="/dashboard/freelancer"
          footer={applyingTo && <ApplyPanel key={applyingTo.id} assignment={applyingTo} application={application} />}
        />
      )}
    </main>
  );
}
