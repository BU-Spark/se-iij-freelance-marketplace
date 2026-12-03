import type { ReactNode } from 'react';
import type { AvailabilityStatus, RosterMember, RosterView } from '../../types/dashboard.types';
import { DayStrip, MonthGrid, WeekStrip } from './AvailabilityStrips';
import RosterCardLayout from './RosterCardLayout';
import styles from './RosterCard.module.css';

const STATUS_LABEL: Record<AvailabilityStatus, string> = {
  available: 'Available',
  busy: 'Busy',
  off: 'Off today',
};

type RosterCardProps = {
  member: RosterMember;
  /** which availability strip to draw; "day" if not given */
  view?: RosterView;
  /** extra row at the bottom, e.g. the roster page's "Remove" control */
  footer?: ReactNode;
};

export default function RosterCard({ member, view = 'day', footer }: RosterCardProps) {
  const isContact = member.pendingEmail === true;
  const meta = isContact ? (member.email ?? '') : [member.specialty, member.city].filter(Boolean).join(' · ');
  const status = isContact
    ? ({ tone: 'pending', label: 'Invited' } as const)
    : { tone: member.status, label: STATUS_LABEL[member.status] };

  return (
    <RosterCardLayout
      name={member.name}
      // two invitations would both read "IF"; the address at least tells them apart
      avatarName={isContact ? member.email : undefined}
      meta={meta}
      status={status}
      className={!isContact && member.status === 'off' ? styles.dimmed : undefined}
      footer={footer}
    >
      {isContact ? (
        // stands in for the availability strip so an invitation lines up with the cards beside it
        <p className={styles.pendingNotice}>{member.note}</p>
      ) : (
        <>
          {view === 'day' && <DayStrip member={member} />}
          {view === 'week' && <WeekStrip member={member} />}
          {view === 'month' && <MonthGrid member={member} />}

          {/* the note talks about today, so only show it in the day view */}
          {view === 'day' && <p className={styles.note}>{member.note}</p>}
        </>
      )}
    </RosterCardLayout>
  );
}
