'use client';

import { useState, type FormEvent } from 'react';
import { useUser } from '@clerk/nextjs';
import { useRouter } from 'next/navigation';
import { clerkMessage } from '../../components/AccountSettings/AccountSettings';
import Field from '../../components/Field/Field';
import InfoCard from '../../components/InfoCard/InfoCard';
import { useToast } from '../../components/Toast/ToastProvider';
import styles from './account.module.css';
import { readJson, errorMessage } from '../../utils/api.utils';

const SAVE_FAILED = 'Could not save your name. Please try again.';

/** The admin's own name: Clerk holds it, and the users row is synced so admin views agree */
export default function AdminAccountForm() {
  const { user } = useUser();
  const router = useRouter();
  const { showToast } = useToast();

  // null means "not edited yet", so the fields follow Clerk until the admin types
  const [firstName, setFirstName] = useState<string | null>(null);
  const [lastName, setLastName] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const first = firstName ?? user?.firstName ?? '';
  const last = lastName ?? user?.lastName ?? '';
  const email = user?.primaryEmailAddress?.emailAddress ?? '';

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!user) return;

    const nextFirst = first.trim();
    const nextLast = last.trim();

    setNameError(nextFirst ? null : 'Add your first name.');
    setSaveError(null);
    if (!nextFirst) return;

    setSaving(true);

    try {
      await user.update({ firstName: nextFirst, lastName: nextLast });

      const response = await fetch('/api/admin/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName: nextFirst, lastName: nextLast }),
      });

      if (!response.ok) {
        const body = (await readJson(response)) as { error?: string } | null;
        throw new Error(errorMessage(body, SAVE_FAILED));
      }

      showToast('Name saved', 'success');
      setFirstName(null);
      setLastName(null);
      // the sidebar identity is server-rendered, so ask for it again with the new name
      router.refresh();
    } catch (error) {
      setSaveError(clerkMessage(error, SAVE_FAILED));
    } finally {
      setSaving(false);
    }
  };

  return (
    <InfoCard title="Name">
      <form className={styles.form} onSubmit={save} noValidate>
        <div className={styles.row}>
          <Field label="First name" error={nameError ?? undefined}>
            <input
              className={styles.input}
              value={first}
              onChange={(event) => setFirstName(event.target.value)}
              autoComplete="given-name"
            />
          </Field>
          <Field label="Last name">
            <input
              className={styles.input}
              value={last}
              onChange={(event) => setLastName(event.target.value)}
              autoComplete="family-name"
            />
          </Field>
        </div>

        <p className={styles.emailRow}>
          <span className={styles.emailLabel}>Sign-in email</span>
          <span className={styles.emailValue}>{email || 'Loading your account…'}</span>
        </p>

        {saveError && (
          <p className={styles.error} role="alert">
            {saveError}
          </p>
        )}

        <div className={styles.actions}>
          <button type="submit" className={styles.save} disabled={saving || !user}>
            {saving ? 'Saving…' : 'Save name'}
          </button>
        </div>
      </form>
    </InfoCard>
  );
}
