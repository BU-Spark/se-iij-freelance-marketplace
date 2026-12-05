'use client';

import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Field } from '../../components';
import { useToast } from '../../components/Toast/ToastProvider';
import type { HomepageCopy } from '../../../lib/homepageCopy';
import styles from '../admin.module.css';
import { readJson, errorMessage } from '../../utils/api.utils';

/** Ask the admin API to replace the homepage copy; the server owns the trim and the required lines */
const saveHomepageCopy = async (copy: HomepageCopy) => {
  const response = await fetch('/api/admin/homepage', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(copy),
  });

  const body = (await readJson(response)) as { copy?: HomepageCopy; error?: string } | null;

  if (!response.ok) {
    throw new Error(errorMessage(body, 'Unable to save the homepage copy right now.'));
  }

  return body?.copy ?? null;
};

/** Edit the four hero lines the public homepage shows */
export default function HomepageForm({ copy }: { copy: HomepageCopy }) {
  const [draft, setDraft] = useState(copy);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  const update = (field: keyof HomepageCopy) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setDraft((current) => ({ ...current, [field]: event.target.value }));

  // The eyebrow may be blank, which hides it; the rest are what the hero is made of
  const canSave = Boolean(draft.headline.trim() && draft.highlightedLine.trim() && draft.blurb.trim());

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canSave || saving) return;

    setSaving(true);

    try {
      const saved = await saveHomepageCopy(draft);

      if (!saved) {
        showToast('Unable to save the homepage copy right now.', 'error');
        return;
      }

      setDraft(saved);
      showToast('Homepage copy saved.');
    } catch (error) {
      console.error('Could not save the homepage copy.', error);
      showToast(error instanceof Error ? error.message : 'Unable to save the homepage copy right now.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className={styles.homepageForm} onSubmit={submit}>
      <p className={styles.hint}>The eyebrow may be left blank to hide it; the other three lines are required.</p>

      <Field label="Eyebrow">
        <input value={draft.eyebrow} onChange={update('eyebrow')} />
      </Field>

      <Field label="Headline">
        <input value={draft.headline} onChange={update('headline')} />
      </Field>

      <Field label="Highlighted line">
        <input value={draft.highlightedLine} onChange={update('highlightedLine')} />
      </Field>

      <Field label="Blurb">
        <textarea rows={4} value={draft.blurb} onChange={update('blurb')} />
      </Field>

      <button type="submit" className={`${styles.action} ${styles.primaryAction}`} disabled={!canSave || saving}>
        {saving ? 'Saving…' : 'Save copy'}
      </button>
    </form>
  );
}
