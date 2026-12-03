'use client';

import { useState } from 'react';
import type { OrgDetails } from '../orgSignup';
import OrgDetailsFields from '../OrgDetailsFields';
import OrgPostedPopup from '../OrgPostedPopup';
import OrgSignupDone from '../OrgSignupDone';
import OrgSignupShell from '../OrgSignupShell';

/** Step 2: the newsroom writes the page freelancers will read about it */
export default function OrgDetailsForm() {
  const [posted, setPosted] = useState<OrgDetails | null>(null);
  const [editing, setEditing] = useState(false);
  const [popupOpen, setPopupOpen] = useState(false);

  if (posted && !editing) {
    return (
      <>
        <OrgSignupShell eyebrow="All done" title="Your page is ready">
          <OrgSignupDone
            data={posted}
            onEdit={() => {
              setEditing(true);
              setPopupOpen(false);
            }}
          />
        </OrgSignupShell>
        {/* outside the shell: its panel's entrance animation would trap a fixed popup inside it */}
        {popupOpen && <OrgPostedPopup name={posted.name.trim()} onClose={() => setPopupOpen(false)} />}
      </>
    );
  }

  return (
    <OrgSignupShell
      eyebrow="Step 2 of 2"
      title="Create your organization page"
      intro="Tell freelancers who you are, what you cover and how to work with you."
    >
      <OrgDetailsFields
        initial={posted ?? undefined}
        onPosted={(_, details) => {
          setPosted(details);
          setEditing(false);
          setPopupOpen(true);
          window.scrollTo({ top: 0 });
        }}
      />
    </OrgSignupShell>
  );
}
