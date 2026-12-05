'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { SearchBox } from '../../components/search/SearchBox';
import { useToast } from '../../components/Toast/ToastProvider';
import type { AccountStatus, AdminAccount } from '../../types/admin.types';
import type { ProfileRole } from '../../types/profile.types';
import { accountQueryString, type AccountFilters } from '../../utils/admin.utils';
import AdminEmptyState from '../components/AdminEmptyState';
import AdminLoadError from '../components/AdminLoadError';
import styles from '../admin.module.css';
import { readJson, errorMessage } from '../../utils/api.utils';

const STATUS_LABELS: Record<AccountStatus, string> = { active: 'Active', suspended: 'Suspended' };
const ROLE_LABELS: Record<ProfileRole, string> = { freelancer: 'Freelancer', editor: 'Editor' };

/** Editor first, so someone with both roles always sees the same order */
const ROLE_ORDER: ProfileRole[] = ['editor', 'freelancer'];

const ROLE_FILTERS: { label: string; value: ProfileRole | undefined }[] = [
  { label: 'Everyone', value: undefined },
  { label: 'Freelancers', value: 'freelancer' },
  { label: 'Editors', value: 'editor' },
];

/** Let the typing settle before asking the server for a new page */
const TYPING_DELAY_MS = 300;

const joined = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

/** Ask the admin API to suspend or reactivate one account; the server bans in Clerk as well */
const saveStatus = async (account: AdminAccount, status: AccountStatus, reason: string) => {
  const response = await fetch(`/api/admin/accounts/${account.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(status === 'suspended' ? { status, reason } : { status }),
  });

  const body = (await readJson(response)) as { account?: AdminAccount; error?: string } | null;

  if (!response.ok) {
    throw new Error(errorMessage(body, 'Unable to update this account right now.'));
  }

  return body?.account ?? null;
};

/** "Freelancer", "Editor", or "Editor and Freelancer" when someone works both sides */
const roleSummary = (roles: ProfileRole[]) =>
  ROLE_ORDER.filter((role) => roles.includes(role))
    .map((role) => ROLE_LABELS[role])
    .join(' and ') || 'No role';

/** The roles this person can be viewed as, in a stable order */
const viewableRoles = (account: AdminAccount) => ROLE_ORDER.filter((role) => account.roles.includes(role));

/** Ask the admin API for a read-only view of one account; it sets the cookie and says where to go */
const startViewing = async (account: AdminAccount, role: ProfileRole) => {
  const response = await fetch(`/api/admin/accounts/${account.id}/view-as`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role }),
  });
  const body = (await readJson(response)) as { redirectTo?: string; error?: string } | null;

  if (!response.ok || !body?.redirectTo) {
    throw new Error(errorMessage(body, 'Unable to open this account.'));
  }

  return body.redirectTo;
};

/** Find people, suspend them with a reason, and reactivate them at any time */
export default function AccountList({
  accounts,
  total,
  counts,
  filters,
  loadFailed = false,
}: {
  accounts: AdminAccount[];
  /** how many people match these filters, so the tab can say "50 of 812" */
  total: number;
  /** how many people are active or suspended overall, for the tab badges */
  counts: Record<AccountStatus, number>;
  filters: AccountFilters;
  /** the server could not load the accounts; say so instead of showing none */
  loadFailed?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [items, setItems] = useState(accounts);
  // typing is echoed locally so the field never lags behind the URL it is about to change
  const [draft, setDraft] = useState(filters.query);
  // the account whose "Suspend" form is open, the reason typed so far, and the account being saved
  const [suspending, setSuspending] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const { showToast } = useToast();
  const typingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // a new page or a fresh suspension arrives as new props; the optimistic copy has to follow
  useEffect(() => setItems(accounts), [accounts]);
  useEffect(() => setDraft(filters.query), [filters.query]);
  useEffect(() => () => clearTimeout(typingTimer.current), []);

  const shown = items;

  const go = (next: Partial<AccountFilters>) => {
    const merged = { ...filters, ...next };
    startTransition(() => router.replace(`/admin/accounts${accountQueryString(merged)}`, { scroll: false }));
  };

  const search = (value: string) => {
    setDraft(value);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => go({ query: value.trim() }), TYPING_DELAY_MS);
  };

  /** Open the read-only view of one account; a full navigation so the new cookie is used */
  const viewAccount = async (account: AdminAccount, role: ProfileRole) => {
    setBusy(account.id);

    try {
      const redirectTo = await startViewing(account, role);
      window.location.assign(redirectTo);
    } catch (error) {
      console.error('Could not open this account.', error);
      showToast(error instanceof Error ? error.message : 'Unable to open this account.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const setStatus = async (account: AdminAccount, status: AccountStatus) => {
    setBusy(account.id);

    try {
      const updated = await saveStatus(account, status, reason.trim());
      if (!updated) {
        showToast('Unable to update this account right now.', 'error');
        return;
      }

      // the row stops matching the tab it was suspended from, so it leaves the list straight away
      setItems((list) =>
        updated.status === filters.status
          ? list.map((a) => (a.id === account.id ? updated : a))
          : list.filter((a) => a.id !== account.id)
      );
      setSuspending(null);
      // the tab counts and the total are counted on the server, so ask it again
      router.refresh();
      showToast(
        status === 'suspended'
          ? `${account.name} is suspended. You can reactivate them under Suspended.`
          : `${account.name} is active again.`,
        status === 'suspended' ? 'info' : 'success'
      );
    } catch (error) {
      console.error('Could not change the account status.', error);
      showToast(error instanceof Error ? error.message : 'Unable to update this account right now.', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section>
      {loadFailed && <AdminLoadError what="the accounts" />}

      <div className={styles.toolbar}>
        <div className={styles.filterBar}>
          <div role="group" aria-label="Account status" className={styles.filters}>
            {(['active', 'suspended'] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={s === filters.status}
                className={styles.filter}
                onClick={() => go({ status: s })}
              >
                {STATUS_LABELS[s]}
                <span className={styles.count}>{counts[s]}</span>
              </button>
            ))}
          </div>

          <div role="group" aria-label="Account role" className={styles.filters}>
            {ROLE_FILTERS.map((r) => (
              <button
                key={r.label}
                type="button"
                aria-pressed={filters.role === r.value}
                className={styles.filter}
                onClick={() => go({ role: r.value })}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <SearchBox
          className={styles.search}
          aria-label="Search accounts"
          placeholder="Search by name or email"
          shortcut=""
          value={draft}
          onChange={search}
        />
      </div>

      <p className={styles.meta} role="status" aria-busy={isPending}>
        Showing {shown.length} of {total}
        {total > shown.length && ' — the newest are first, so narrow the search to see more.'}
      </p>

      {shown.length === 0 ? (
        // a failed load is not "no accounts", so say nothing about the list when it is unknown
        !loadFailed && (
          <AdminEmptyState
            title="No accounts found"
            hint={
              filters.query || filters.role
                ? 'Try a different name, email or role.'
                : `No ${STATUS_LABELS[filters.status].toLowerCase()} accounts right now.`
            }
          />
        )
      ) : (
        <ul className={clsx(styles.list, isPending && styles.stale)}>
          {shown.map((account) => (
            <li key={account.id} className={clsx(styles.row, styles[account.status])}>
              <div className={styles.rowTop}>
                <div>
                  <h2 className={styles.rowTitle}>{account.name}</h2>
                  <p className={styles.meta}>
                    {roleSummary(account.roles)} · {account.email}
                  </p>
                </div>
                <span className={clsx(styles.status, styles[account.status])}>{STATUS_LABELS[account.status]}</span>
              </div>

              {account.suspensionReason && (
                <p className={styles.reason}>
                  <span className={styles.reasonLabel}>Why they were suspended</span>
                  {account.suspensionReason}
                </p>
              )}

              {suspending === account.id ? (
                <form
                  className={styles.suspendForm}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void setStatus(account, 'suspended');
                  }}
                >
                  <label htmlFor={`reason-${account.id}`}>Why are you suspending {account.name}?</label>
                  <textarea id={`reason-${account.id}`} value={reason} onChange={(e) => setReason(e.target.value)} />
                  <div className={styles.actions}>
                    <button type="button" className={styles.action} onClick={() => setSuspending(null)}>
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className={clsx(styles.action, styles.dangerAction)}
                      disabled={!reason.trim() || busy === account.id}
                    >
                      Suspend account
                    </button>
                  </div>
                </form>
              ) : (
                <div className={clsx(styles.rowFooter, styles.spaced)}>
                  <p className={styles.meta}>Joined {joined(account.joinedAt)}</p>
                  <div className={styles.actions} role="group" aria-label={`Actions for ${account.name}`}>
                    {viewableRoles(account).map((role) => (
                      <button
                        key={role}
                        type="button"
                        className={styles.action}
                        disabled={busy === account.id}
                        aria-label={`View the app as ${account.name} (${role}), read only`}
                        onClick={() => void viewAccount(account, role)}
                      >
                        View as {role}
                      </button>
                    ))}
                    {account.status === 'active' ? (
                      <button
                        type="button"
                        className={styles.action}
                        disabled={busy === account.id}
                        onClick={() => {
                          setSuspending(account.id);
                          setReason('');
                        }}
                      >
                        Suspend
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={clsx(styles.action, styles.primaryAction)}
                        disabled={busy === account.id}
                        onClick={() => void setStatus(account, 'active')}
                      >
                        Reactivate
                      </button>
                    )}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
