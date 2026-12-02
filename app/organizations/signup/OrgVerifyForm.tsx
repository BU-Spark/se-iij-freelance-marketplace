'use client';

import { FormEvent, useState } from 'react';
import { Field } from '../../components';
import OrgSignupShell from './OrgSignupShell';
import auth from '../../login/login.module.css';

type OrgVerifyFormProps = {
  email: string;
  error?: string;
  submitting: boolean;
  onVerify: (code: string) => void;
};

/** The code Clerk emails to prove the work address belongs to the person signing up */
export default function OrgVerifyForm({ email, error, submitting, onVerify }: OrgVerifyFormProps) {
  const [code, setCode] = useState('');

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onVerify(code.trim());
  };

  return (
    <OrgSignupShell eyebrow="Step 1 of 2" title="Check your email" intro={`We sent a verification code to ${email}.`}>
      <form className={auth.form} onSubmit={submit} noValidate>
        <Field label="Verification code" error={error}>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            aria-invalid={!!error}
          />
        </Field>
        <button type="submit" className={auth.submit} disabled={submitting}>
          {submitting ? 'Verifying…' : 'Verify email'}
        </button>
      </form>
    </OrgSignupShell>
  );
}
