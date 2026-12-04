'use client';

import { useState } from 'react';
import Modal from '../Modal/Modal';
import OrgDetailsFields from '../../organizations/signup/OrgDetailsFields';
import styles from './OrgPicker.module.css';
import type { OrgOption } from '../../types/onboarding.types';

type OrgPickerProps = {
  orgs: OrgOption[];
  selected: string;
  onSelect: (id: string) => void;
  onAdd: (o: OrgOption) => void;
};

export default function OrgPicker({ orgs, selected, onSelect, onAdd }: OrgPickerProps) {
  const [creating, setCreating] = useState(false);

  return (
    <div className={styles.orgGrid}>
      {orgs.map((o) => (
        <button
          key={o.id}
          type="button"
          className={styles.orgCard}
          data-active={selected === o.id}
          onClick={() => onSelect(o.id)}
        >
          <strong>{o.name}</strong>
          <span>{o.city}</span>
        </button>
      ))}

      <button type="button" className={styles.orgNew} onClick={() => setCreating(true)}>
        <span>＋</span> Create a new organization page
      </button>

      {creating && (
        <Modal
          title="Create your organization page"
          subtitle="Tell freelancers who you are, what you cover and how to work with you."
          onClose={() => setCreating(false)}
        >
          <div className={styles.dialog}>
            <OrgDetailsFields
              onPosted={(organization) => {
                onAdd(organization);
                setCreating(false);
              }}
            />
          </div>
        </Modal>
      )}
    </div>
  );
}
