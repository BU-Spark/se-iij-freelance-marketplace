'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useClerk, useUser } from '@clerk/nextjs';
import PasswordField from '../PasswordField/PasswordField';
import { useToast } from '../Toast/ToastProvider';
import { DeviceIcon } from '../icons/DeviceIcon';
import { MailIcon } from '../icons/MailIcon';
import { clerkMessage } from '../../utils/clerk.utils';
import { formatShortDate } from '../../utils/date.utils';
import { MIN_PASSWORD_LENGTH, validatePassword, validatePasswordConfirmation } from '../../utils/password.utils';
import SettingsCard from './SettingsCard';
import cardStyles from './SettingsCard.module.css';
import styles from './AccountSettings.module.css';

/** Shapes taken from the Clerk resources, so nothing here imports Clerk's internal types */
type ClerkUser = NonNullable<ReturnType<typeof useUser>['user']>;
type ClerkSession = Awaited<ReturnType<ClerkUser['getSessions']>>[number];

const sessionName = (session: ClerkSession): string => {
  const activity = session.latestActivity;
  const browser = activity?.browserName?.trim();
  const device = activity?.deviceType?.trim();
  if (browser) return browser;
  if (device && device !== 'browser') return device;
  return 'Unknown device';
};

const sessionMeta = (session: ClerkSession): string => {
  const activity = session.latestActivity;
  const place = [activity?.city, activity?.country].filter(Boolean).join(', ');
  const when = session.lastActiveAt ? formatShortDate(session.lastActiveAt) : '';
  return [place, when && `Last active ${when}`].filter(Boolean).join(' · ');
};

type AccountSettingsProps = {
  /** Shown until Clerk hands back the signed-in user, so the card is never blank */
  fallbackEmail?: string;
  /** Offers a one-time-code check for the sign-in email. Only the admin account page opts in. */
  allowEmailVerification?: boolean;
};

/**
 * The sign-in side of settings: which email signs you in, the password, and the devices that are
 * signed in. Everything here is Clerk's, so the email itself is shown but not edited here.
 */
export default function AccountSettings({ fallbackEmail, allowEmailVerification = false }: AccountSettingsProps) {
  const { user } = useUser();
  const { signOut, session } = useClerk();
  const { showToast } = useToast();

  const [editingPassword, setEditingPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [signOutOthers, setSignOutOthers] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [sessions, setSessions] = useState<ClerkSession[]>([]);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [busySession, setBusySession] = useState<string | null>(null);
  const [signingOutOthers, setSigningOutOthers] = useState(false);

  const [verifyingEmail, setVerifyingEmail] = useState<'send' | 'verify' | null>(null);
  const [codeSent, setCodeSent] = useState(false);
  const [emailCode, setEmailCode] = useState('');
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const currentSessionId = session?.id;
  const passwordEnabled = user?.passwordEnabled ?? false;
  const primaryEmail = user?.primaryEmailAddress ?? null;
  const email = primaryEmail?.emailAddress ?? fallbackEmail ?? '';
  const emailVerified = primaryEmail?.verification?.status === 'verified';

  const otherSessions = useMemo(
    () => sessions.filter((item) => item.id !== currentSessionId),
    [sessions, currentSessionId]
  );

  const loadSessions = useCallback(async () => {
    if (!user) return;

    setSessionsError(null);
    try {
      setSessions(await user.getSessions());
    } catch {
      setSessionsError('Could not load the devices you are signed in on.');
    }
  }, [user]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const resetPasswordForm = () => {
    setEditingPassword(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setSignOutOthers(true);
    setFormError(null);
  };

  const savePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (!user) return;

    const passwordError = validatePassword(newPassword);
    if (passwordError) {
      setFormError(passwordError);
      return;
    }
    const confirmationError = validatePasswordConfirmation(newPassword, confirmPassword);
    if (confirmationError) {
      setFormError(confirmationError);
      return;
    }

    setFormError(null);
    setSaving(true);

    try {
      await user.updatePassword({
        ...(passwordEnabled ? { currentPassword } : {}),
        newPassword,
        signOutOfOtherSessions: signOutOthers,
      });

      showToast(passwordEnabled ? 'Password updated' : 'Password set', 'success');
      resetPasswordForm();

      // other sessions may just have been ended, so the list would be stale
      if (signOutOthers) void loadSessions();
    } catch (error) {
      setFormError(clerkMessage(error, 'Could not update your password. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const revokeSession = async (target: ClerkSession) => {
    setBusySession(target.id);
    try {
      await target.revoke();
      setSessions((list) => list.filter((item) => item.id !== target.id));
      showToast('Signed out of that device', 'success');
    } catch (error) {
      showToast(clerkMessage(error, 'Could not sign out of that device.'), 'error');
    } finally {
      setBusySession(null);
    }
  };

  const revokeOthers = async () => {
    if (otherSessions.length === 0) return;

    setSigningOutOthers(true);
    try {
      await Promise.all(otherSessions.map((item) => item.revoke()));
      setSessions((list) => list.filter((item) => item.id === currentSessionId));
      showToast('Signed out of your other devices', 'success');
    } catch (error) {
      showToast(clerkMessage(error, 'Could not sign out of your other devices.'), 'error');
      void loadSessions();
    } finally {
      setSigningOutOthers(false);
    }
  };

  const sendEmailCode = async () => {
    if (!primaryEmail) return;

    setVerifyError(null);
    setVerifyingEmail('send');
    try {
      await primaryEmail.prepareVerification({ strategy: 'email_code' });
      setCodeSent(true);
      setVerifyNotice(`We sent a 6-digit code to ${primaryEmail.emailAddress}.`);
    } catch (error) {
      setVerifyError(clerkMessage(error, 'Could not send the code. Please try again.'));
    } finally {
      setVerifyingEmail(null);
    }
  };

  const verifyEmail = async () => {
    if (!primaryEmail || !user) return;

    setVerifyError(null);
    setVerifyingEmail('verify');
    try {
      const result = await primaryEmail.attemptVerification({ code: emailCode.trim() });

      if (result.verification?.status !== 'verified') {
        setVerifyError('That verification code is not valid.');
        return;
      }

      // the badge reads Clerk's resource, so reload it after the address is proven
      await user.reload();
      setCodeSent(false);
      setEmailCode('');
      setVerifyNotice(null);
      showToast('Email verified', 'success');
    } catch (error) {
      setVerifyError(clerkMessage(error, 'That verification code is not valid.'));
    } finally {
      setVerifyingEmail(null);
    }
  };

  const othersCount = otherSessions.length;

  return (
    <div className={styles.stack}>
      <SettingsCard title="Sign-in email" hint="The address you use to sign in and to receive notifications from us.">
        <div className={styles.row}>
          <span className={styles.rowIcon} aria-hidden="true">
            <MailIcon />
          </span>
          <span className={styles.rowBody}>
            <span className={styles.rowValue}>{email || 'Loading your account…'}</span>
            {email && (
              <span className={styles.badges}>
                <span className={styles.badge}>Primary</span>
                <span className={emailVerified ? `${styles.badge} ${styles.badgeOk}` : styles.badge}>
                  {emailVerified ? 'Verified' : 'Not verified yet'}
                </span>
              </span>
            )}
          </span>
        </div>

        {allowEmailVerification && primaryEmail && !emailVerified && (
          <div className={styles.verify}>
            {codeSent ? (
              <>
                <p className={styles.verifyNotice} role="status">
                  {verifyNotice}
                </p>
                <div className={styles.verifyControls}>
                  <label className={styles.verifyField}>
                    <span className={styles.verifyLabel}>Verification code</span>
                    <input
                      className={styles.verifyInput}
                      value={emailCode}
                      onChange={(event) => setEmailCode(event.target.value)}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      aria-label="Verification code"
                    />
                  </label>
                  <button
                    type="button"
                    className={styles.buttonPrimary}
                    onClick={() => void verifyEmail()}
                    disabled={verifyingEmail === 'verify' || !emailCode.trim()}
                  >
                    {verifyingEmail === 'verify' ? 'Verifying…' : 'Verify'}
                  </button>
                  <button
                    type="button"
                    className={styles.button}
                    onClick={() => void sendEmailCode()}
                    disabled={verifyingEmail === 'send'}
                  >
                    {verifyingEmail === 'send' ? 'Sending…' : 'Send a new code'}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className={cardStyles.hint}>
                  We&apos;ll email a one-time code to this address to prove it&apos;s yours.
                </p>
                <div className={styles.verifyControls}>
                  <button
                    type="button"
                    className={styles.button}
                    onClick={() => void sendEmailCode()}
                    disabled={verifyingEmail === 'send'}
                  >
                    {verifyingEmail === 'send' ? 'Sending…' : 'Verify email'}
                  </button>
                </div>
              </>
            )}

            {verifyError && (
              <p className={styles.verifyError} role="alert">
                {verifyError}
              </p>
            )}
          </div>
        )}
      </SettingsCard>

      <SettingsCard
        title="Password"
        hint={
          passwordEnabled
            ? 'Change the password you use to sign in.'
            : 'Your account signs in with another method. Set a password to sign in with email too.'
        }
        action={
          !editingPassword && (
            <button type="button" className={styles.button} onClick={() => setEditingPassword(true)}>
              {passwordEnabled ? 'Change password' : 'Set a password'}
            </button>
          )
        }
      >
        {editingPassword && (
          <form className={styles.form} onSubmit={savePassword} noValidate>
            {passwordEnabled && (
              <PasswordField
                label="Current password"
                value={currentPassword}
                onChange={setCurrentPassword}
                autoComplete="current-password"
              />
            )}
            <PasswordField
              label="New password"
              value={newPassword}
              onChange={setNewPassword}
              hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
              hintMet={newPassword.length >= MIN_PASSWORD_LENGTH}
            />
            <PasswordField
              label="Confirm new password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              error={
                confirmPassword.length > 0 ? validatePasswordConfirmation(newPassword, confirmPassword) : undefined
              }
            />

            <label className={styles.checkbox}>
              <input
                type="checkbox"
                checked={signOutOthers}
                onChange={(event) => setSignOutOthers(event.target.checked)}
              />
              <span>Sign out of my other devices</span>
            </label>

            {formError && (
              <p className={styles.formError} role="alert">
                {formError}
              </p>
            )}

            <div className={styles.actions}>
              <button type="button" className={styles.button} onClick={resetPasswordForm} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className={styles.buttonPrimary} disabled={saving}>
                {saving ? 'Saving…' : 'Save password'}
              </button>
            </div>
          </form>
        )}
      </SettingsCard>

      <SettingsCard
        title="Where you're signed in"
        hint="Devices with an open session. Sign out anything you do not recognise."
        action={
          <button
            type="button"
            className={styles.button}
            onClick={() => void revokeOthers()}
            disabled={othersCount === 0 || signingOutOthers}
          >
            {signingOutOthers ? 'Signing out…' : 'Sign out other devices'}
          </button>
        }
      >
        {sessionsError ? (
          <p className={styles.formError} role="status">
            {sessionsError}
          </p>
        ) : sessions.length === 0 ? (
          <p className={cardStyles.hint} role="status">
            Loading your sessions…
          </p>
        ) : (
          <ul className={styles.sessionList}>
            {sessions.map((item) => {
              const current = item.id === currentSessionId;
              return (
                <li key={item.id} className={current ? `${styles.session} ${styles.currentSession}` : styles.session}>
                  <span className={styles.rowIcon} aria-hidden="true">
                    <DeviceIcon />
                  </span>
                  <span className={styles.rowBody}>
                    <span className={styles.rowValue}>{sessionName(item)}</span>
                    <span className={styles.rowMeta}>{sessionMeta(item)}</span>
                  </span>
                  {current ? (
                    <span className={`${styles.badge} ${styles.badgeOk}`}>This device</span>
                  ) : (
                    <button
                      type="button"
                      className={styles.buttonSmall}
                      onClick={() => void revokeSession(item)}
                      disabled={busySession === item.id}
                      aria-label={`Sign out of ${sessionName(item)}`}
                    >
                      {busySession === item.id ? 'Signing out…' : 'Sign out'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </SettingsCard>

      <SettingsCard
        title="Sign out"
        hint="End this session on this device. Your profile and pitches are kept."
        danger
        action={
          <button type="button" className={styles.dangerButton} onClick={() => signOut({ redirectUrl: '/' })}>
            Sign out
          </button>
        }
      />
    </div>
  );
}
