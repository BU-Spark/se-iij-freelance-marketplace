import type { PitchStatus } from '../../types/dashboard.types';
import { PITCH_STATUS_LABEL } from '../../dashboard/pitches/constants';
import styles from './PitchStatusPill.module.css';

type PitchStatusPillProps = {
  status: PitchStatus;
  /** "large" for the status heading of an open pitch; the inbox list uses the default */
  size?: 'small' | 'large';
};

/** A pitch's review status as a coloured pill, the same on the inbox list and the open pitch */
export default function PitchStatusPill({ status, size = 'small' }: PitchStatusPillProps) {
  return <span className={`${styles.pill} ${styles[size]} ${styles[status]}`}>{PITCH_STATUS_LABEL[status]}</span>;
}
