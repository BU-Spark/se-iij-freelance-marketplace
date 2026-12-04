'use client';

import SidePanel from '../../../components/SidePanel/SidePanel';
import DetailList from '../../../components/DetailList/DetailList';
import talentStyles from '../../talent/talent.module.css';
import { REACH_DETAIL, type OrgProfile } from './constants';
import styles from './organizations.module.css';

type OrganizationPanelProps = {
  org: OrgProfile;
  onClose: () => void;
};

/** The right-hand drawer with everything a freelancer reads before pitching a newsroom */
export default function OrganizationPanel({ org, onClose }: OrganizationPanelProps) {
  return (
    <SidePanel title={org.name} side="right" tone="navy" onClose={onClose}>
      <div className={styles.panelBody}>
        <p className={styles.tagline}>{org.tagline}</p>
        <p className={styles.meta}>
          {org.city} · {org.website}
        </p>

        <ul className={talentStyles.chipList} aria-label="Beats">
          {org.beats.map((beat) => (
            <li key={beat} className={talentStyles.medium}>
              {beat}
            </li>
          ))}
        </ul>

        <DetailList
          items={[
            { label: 'Opportunities', value: REACH_DETAIL[org.reach], wide: true },
            ...(org.founded ? [{ label: 'Founded', value: org.founded }] : []),
            ...(org.staffSize ? [{ label: 'Staff', value: org.staffSize }] : []),
            { label: 'Rate', value: org.rate },
            {
              label: 'Open work',
              value: `${org.openAssignments} open ${org.openAssignments === 1 ? 'assignment' : 'assignments'}`,
            },
          ]}
        />

        <section className={styles.panelSection}>
          <h3>About</h3>
          <p>{org.bio}</p>
        </section>

        {org.cadence && (
          <section className={styles.panelSection}>
            <h3>Publishing cadence</h3>
            <p>{org.cadence}</p>
          </section>
        )}

        {org.coverage && (
          <section className={styles.panelSection}>
            <h3>What they cover</h3>
            <ul>
              {org.coverage.map((topic) => (
                <li key={topic}>{topic}</li>
              ))}
            </ul>
          </section>
        )}

        {org.paymentTerms && (
          <section className={styles.panelSection}>
            <h3>Payment terms</h3>
            <p>{org.paymentTerms}</p>
          </section>
        )}
      </div>
    </SidePanel>
  );
}
