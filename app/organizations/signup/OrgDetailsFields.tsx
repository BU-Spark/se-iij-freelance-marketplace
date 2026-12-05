'use client';

import { FormEvent, useState } from 'react';
import { Field, TagInput } from '../../components';
import { REACH_DETAIL, REACH_LABEL, type OrgReach } from '../../dashboard/freelancer/organizations/constants';
import { EMPTY_DETAILS, ORG_BEATS, type OrgDetails } from './orgSignup';
import { validateOrgDetails, type OrgDetailsErrors } from './orgSignup.validation';
import OrgPagePreview from './OrgPagePreview';
import auth from '../../login/login.module.css';
import styles from './organizationSignup.module.css';
import { readJson, errorMessage } from '../../utils/api.utils';

const REACHES = Object.keys(REACH_LABEL) as OrgReach[];
const POST_FAILED = 'Unable to post your organization right now. Please try again.';

/** What the onboarding picker needs from the page the server has just saved */
export type PostedOrganization = { id: string; name: string; city: string };

type OrgDetailsFieldsProps = {
  /** Runs once the server has saved the page */
  onPosted: (organization: PostedOrganization, details: OrgDetails) => void;
  /** Seeds the form so returning to edit a posted page keeps its answers */
  initial?: OrgDetails;
};

/** The newsroom's page fields, shared by the signup step and the onboarding dialog */
export default function OrgDetailsFields({ onPosted, initial }: OrgDetailsFieldsProps) {
  const [data, setData] = useState<OrgDetails>(initial ?? EMPTY_DETAILS);
  const [errors, setErrors] = useState<OrgDetailsErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);

  /** Typing in a field clears its error; it is checked again on the next submit */
  const update = <K extends keyof OrgDetails>(key: K, value: OrgDetails[K]) => {
    setData((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  /** Props shared by every plain text input */
  const bind = (key: Exclude<keyof OrgDetails, 'beats' | 'reach'>) => ({
    name: key,
    value: data[key],
    'aria-invalid': !!errors[key],
    onChange: (event: { target: { value: string } }) => update(key, event.target.value),
  });

  /** Sends the page to the server, and only calls it posted once the server has saved it */
  const post = async () => {
    setSubmitting(true);
    setPostError(null);
    try {
      const response = await fetch('/api/organizations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const body = (await readJson(response)) as { error?: string } | null;
        setPostError(errorMessage(body, POST_FAILED));
        return;
      }

      const body = (await readJson(response)) as { organization?: PostedOrganization } | null;
      if (!body?.organization) {
        setPostError(POST_FAILED);
        return;
      }

      onPosted(body.organization, data);
    } catch {
      setPostError(POST_FAILED);
    } finally {
      setSubmitting(false);
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const found = validateOrgDetails(data);
    setErrors(found);

    if (Object.keys(found).length === 0) {
      void post();
      return;
    }

    // take the person to the first problem; the beats box has no named input to focus
    const first = Object.keys(found).find((key) => key !== 'beats');
    if (first) (event.currentTarget.elements.namedItem(first) as HTMLElement | null)?.focus();
  };

  return (
    <form className={auth.form} onSubmit={submit} noValidate>
      <fieldset className={styles.section}>
        <legend className={styles.legend}>Your newsroom</legend>
        <Field label="Organization name" error={errors.name}>
          <input type="text" autoComplete="organization" placeholder="The Meridian Post" {...bind('name')} />
        </Field>
        <div className={styles.row}>
          <Field label="Website" error={errors.website}>
            <input type="url" autoComplete="url" placeholder="meridianpost.com" {...bind('website')} />
          </Field>
          <Field label="City" error={errors.city}>
            <input type="text" placeholder="New York, or Remote" {...bind('city')} />
          </Field>
        </div>

        <fieldset className={styles.reach}>
          <legend>Who can pitch you</legend>
          {REACHES.map((reach) => (
            <label key={reach} className={styles.option}>
              <input
                type="radio"
                name="reach"
                value={reach}
                checked={data.reach === reach}
                onChange={() => update('reach', reach)}
              />
              <span>{REACH_DETAIL[reach]}</span>
            </label>
          ))}
        </fieldset>
      </fieldset>

      <fieldset className={styles.section}>
        <legend className={styles.legend}>What freelancers see</legend>
        <Field label="Tagline" error={errors.tagline}>
          <input type="text" placeholder="One line on what you publish" {...bind('tagline')} />
        </Field>
        <Field label="About" error={errors.bio}>
          <textarea rows={4} placeholder="Your coverage, your readers and what editors look for" {...bind('bio')} />
        </Field>
        <Field label="Beats" error={errors.beats} group>
          <TagInput
            ariaLabel="Beats"
            placeholder="Type to search beats"
            tags={data.beats}
            onChange={(beats) => update('beats', beats)}
            suggestions={ORG_BEATS}
            allowCustom={false}
          />
        </Field>
        <Field label="Typical rate (optional)">
          <input type="text" placeholder="$1.00 / word" {...bind('rate')} />
        </Field>
      </fieldset>

      <OrgPagePreview data={data} />

      {Object.values(errors).some(Boolean) && (
        <p role="alert" className={styles.formError}>
          Check the highlighted fields.
        </p>
      )}

      {postError && (
        <p role="alert" className={styles.formError}>
          {postError}
        </p>
      )}

      <button type="submit" className={auth.submit} disabled={submitting}>
        {submitting ? (
          'Posting…'
        ) : (
          <>
            Create organization page <span aria-hidden="true">→</span>
          </>
        )}
      </button>
    </form>
  );
}
