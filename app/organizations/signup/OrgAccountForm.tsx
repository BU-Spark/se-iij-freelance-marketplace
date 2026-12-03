'use client';

import { useAuth } from '@clerk/nextjs';
import { useSignUp } from '@clerk/nextjs/legacy';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { Field, PasswordField } from '../../components';
import { MIN_PASSWORD_LENGTH } from '../../utils/password.utils';
import { DETAILS_PATH, EMPTY_ACCOUNT, type OrgAccount } from './orgSignup';
import { validateOrgAccount, type OrgAccountErrors } from './orgSignup.validation';
import OrgSignupShell from './OrgSignupShell';
import OrgVerifyForm from './OrgVerifyForm';
import auth from '../../login/login.module.css';

/** Clerk explains what went wrong inside an `errors` list */
const clerkMessage = (error: unknown, fallback: string) => {
  const first = (error as { errors?: Array<{ longMessage?: string; message?: string }> } | null)?.errors?.[0];
  return first?.longMessage ?? first?.message ?? fallback;
};

/** Step 1 of registering a newsroom: the login that will own the page */
export default function OrgAccountForm() {
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const { isLoaded, signUp, setActive } = useSignUp();
  const [verifying, setVerifying] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [signUpError, setSignUpError] = useState<string>();
  const [account, setAccount] = useState<OrgAccount>(EMPTY_ACCOUNT);
  const [errors, setErrors] = useState<OrgAccountErrors>({});

  /** Typing in a field clears its error; a new password also reopens the confirmation */
  const update = (key: keyof OrgAccount, value: string) => {
    setAccount((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({
      ...current,
      [key]: undefined,
      ...(key === 'password' ? { confirmPassword: undefined } : {}),
    }));
  };

  /** Props shared by the two plain text inputs */
  const bind = (key: 'contactName' | 'email') => ({
    name: key,
    value: account[key],
    'aria-invalid': !!errors[key],
    onChange: (event: { target: { value: string } }) => update(key, event.target.value),
  });

  const createAccount = async () => {
    if (!isLoaded) return;
    setSubmitting(true);
    setSignUpError(undefined);
    try {
      await signUp.create({
        emailAddress: account.email.trim(),
        password: account.password,
        unsafeMetadata: { contactName: account.contactName.trim() },
      });
      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
      setVerifying(true);
    } catch (error) {
      setSignUpError(clerkMessage(error, 'Unable to create your account. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const verify = async (code: string) => {
    if (!isLoaded) return;
    setSubmitting(true);
    setSignUpError(undefined);
    try {
      const result = await signUp.attemptEmailAddressVerification({ code });
      if (result.status !== 'complete') {
        setSignUpError('Your account is not finished yet. Check the code and try again.');
        return;
      }
      await setActive({ session: result.createdSessionId });
      router.push(DETAILS_PATH);
    } catch (error) {
      setSignUpError(clerkMessage(error, 'That verification code is not valid.'));
    } finally {
      setSubmitting(false);
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const found = validateOrgAccount(account);
    setErrors(found);

    const first = Object.keys(found)[0];
    if (first) (event.currentTarget.elements.namedItem(first) as HTMLElement | null)?.focus();
    else void createAccount();
  };

  if (verifying) {
    return <OrgVerifyForm email={account.email.trim()} error={signUpError} submitting={submitting} onVerify={verify} />;
  }

  if (isSignedIn) {
    return (
      <OrgSignupShell
        eyebrow="Step 1 of 2"
        title="You are already logged in"
        intro="Your organization page will be posted from this account."
      >
        <p className={auth.signupPrompt}>
          <Link href={DETAILS_PATH}>Continue to your organization page</Link>
        </p>
      </OrgSignupShell>
    );
  }

  return (
    <OrgSignupShell
      eyebrow="Step 1 of 2"
      title="Sign up your newsroom"
      intro="Start with your login. Next you will build the page freelancers see."
    >
      <form className={auth.form} onSubmit={submit} noValidate>
        <Field label="Your name" error={errors.contactName}>
          <input type="text" autoComplete="name" {...bind('contactName')} />
        </Field>
        <Field label="Work email" error={errors.email}>
          <input type="email" autoComplete="email" placeholder="you@yournewsroom.com" {...bind('email')} />
        </Field>
        <PasswordField
          label="Password"
          name="password"
          value={account.password}
          onChange={(value) => update('password', value)}
          error={errors.password}
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          hintMet={account.password.length >= MIN_PASSWORD_LENGTH}
        />
        <PasswordField
          label="Confirm password"
          name="confirmPassword"
          value={account.confirmPassword}
          onChange={(value) => update('confirmPassword', value)}
          error={errors.confirmPassword}
        />

        {signUpError && <p role="alert">{signUpError}</p>}
        {/* Clerk draws its bot check here when it needs one */}
        <div id="clerk-captcha" />

        <button type="submit" className={auth.submit} disabled={submitting}>
          {submitting ? (
            'Creating account…'
          ) : (
            <>
              Continue <span aria-hidden="true">→</span>
            </>
          )}
        </button>
      </form>

      <p className={auth.signupPrompt}>
        Already have an account? <Link href="/login">Log in</Link>
      </p>
    </OrgSignupShell>
  );
}
