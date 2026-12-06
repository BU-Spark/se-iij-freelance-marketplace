'use client';

import InfoCard from '../../InfoCard/InfoCard';
import DetailList from '../../DetailList/DetailList';
import EditButton from './EditButton';
import { useOrganizations } from '../../../hooks';
import { ROLE_CONFIG, organizationName } from '../config/roleConfig';
import { factText } from '../../../utils/profile.utils';
import type { RoleDetails } from '../../../types/profile.types';
import styles from '../Profile.module.css';

type RoleCardProps = {
  details: RoleDetails;
  onEdit?: () => void;
};

export default function RoleCard({ details, onEdit }: RoleCardProps) {
  const config = ROLE_CONFIG[details.role];
  const { orgs } = useOrganizations();

  // the same list the edit form offers, so a posted newsroom shows its name here too
  const resolveOrganization = (id: string) => orgs.find((org) => org.id === id)?.name ?? organizationName(id);

  return (
    <InfoCard
      title={
        <span className={styles.pill} style={{ background: config.tint, color: config.ink }}>
          {config.label}
        </span>
      }
      accent={config.accent}
      action={onEdit && <EditButton label={`Edit ${config.label} details`} onClick={onEdit} />}
    >
      {/* the role config decides which fields to show and how to label them */}
      <DetailList
        columns={1}
        items={config.fields.map((field) => ({
          label: field.label,
          value: factText(details.facts[field.key], field.type === 'org' ? resolveOrganization : undefined),
        }))}
      />
    </InfoCard>
  );
}
