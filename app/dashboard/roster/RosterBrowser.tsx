'use client';

import { useState } from 'react';
import { FilterBuilder, RosterCard, ReportButton, useToast } from '../../components';
import FavoriteButton from '../../components/FavoriteButton/FavoriteButton';
import { HeartIcon } from '../../components/icons/HeartIcon';
import Modal from '../../components/Modal/Modal';
import Notify from '../../components/Notify/Notify';
import { useFavorites } from '../../hooks/useFavorites';
import { useRoster } from '../../hooks/useRoster';
import InvitePicker from './InvitePicker';
import type { AvailabilityStatus, RosterInviteStatus, RosterMember } from '../../types/dashboard.types';
import { memberRelevanceFields } from '../../utils/dashboard.utils';
import {
  conditionsMatch,
  type FilterCondition,
  type FilterFieldOption,
  type FilterMatch,
} from '../../utils/filter.utils';
import { rankBy } from '../../utils/relevance.utils';
import { US_STATE_NAMES, matchesLocation, usStateOf } from '../../utils/location.utils';
import { isValidEmail } from '../../utils/validation.utils';
import styles from './roster.module.css';
import { readJson, errorMessage } from '../../utils/api.utils';

type RosterBrowserProps = {
  /** whose favorites the hearts show */
  editorId?: string;
  /** freelancers saved to the roster, including anyone notified who has not answered */
  members: RosterMember[];
  /** everyone else, who can still be saved */
  invitable: RosterMember[];
  /** email addresses saved before that person had an account */
  contacts?: RosterMember[];
  /** the load failed, which is different from an empty roster */
  loadFailed?: boolean;
};

type SortKey = 'name' | 'recent' | 'availability' | 'relevance';

type RosterFilterField = 'beat' | 'location';

type RosterStatusFilter = '' | AvailabilityStatus | 'invited';

const ROSTER_FILTER_FIELDS: FilterFieldOption<RosterFilterField>[] = [
  { value: 'beat', label: 'Beat' },
  { value: 'location', label: 'Location' },
];

const STATUS_FILTERS: { value: RosterStatusFilter; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'available', label: 'Available' },
  { value: 'busy', label: 'Busy' },
  { value: 'off', label: 'Off today' },
  { value: 'invited', label: 'Invited' },
];

const STATUS_RANK: Record<AvailabilityStatus, number> = { available: 0, busy: 1, off: 2 };

const beatsOf = (member: RosterMember) => member.beats ?? [member.specialty];

/** Unique, sorted values for a dropdown */
const options = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));

const formatAdded = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** Search text matches the name, any beat, the city, or the address of an email invitation */
function matchesQuery(member: RosterMember, query: string) {
  if (!query) return true;
  return [member.name, member.email ?? '', member.city, ...beatsOf(member)].some((value) =>
    value.toLowerCase().includes(query)
  );
}

function compare(sort: SortKey) {
  return (a: RosterMember, b: RosterMember) => {
    if (sort === 'recent') return (b.invitedAt ?? '').localeCompare(a.invitedAt ?? '');
    if (sort === 'availability' && a.status !== b.status) return STATUS_RANK[a.status] - STATUS_RANK[b.status];
    // relevance settles its own ties, and with no search text there is nothing else to rank
    return a.name.localeCompare(b.name);
  };
}

/** An email-only save, drawn like the other roster cards until that person joins */
const contactMember = (contact: { id: string; email: string; invitedAt: string; notified: boolean }): RosterMember => ({
  id: contact.id,
  name: 'Invited freelancer',
  specialty: '',
  beats: [],
  email: contact.email,
  pendingEmail: true,
  city: '',
  status: 'off',
  openHours: [],
  note: 'Waiting for them to join StoryMatch',
  weekDays: [false, false, false, false, false, false, false],
  monthDays: Array(30).fill(false),
  invitedAt: contact.invitedAt,
  notified: contact.notified,
  inviteStatus: contact.notified ? 'pending' : 'accepted',
});

/*
 * Saves and removals go through the roster API; the list only changes once the server confirms them,
 * so a failed request shows an error instead of a roster that is not really there.
 */
export default function RosterBrowser({
  editorId = '',
  members,
  invitable,
  contacts = [],
  loadFailed = false,
}: RosterBrowserProps) {
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [conditions, setConditions] = useState<FilterCondition<RosterFilterField>[]>([]);
  const [match, setMatch] = useState<FilterMatch>('all');
  const [status, setStatus] = useState<RosterStatusFilter>('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sort, setSort] = useState<SortKey>('name');

  const [inviting, setInviting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  /** notify the people being added; off by default so saves stay private */
  const [notifyOnAdd, setNotifyOnAdd] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const { people: roster, setPeople: setRoster, busyId, notify, remove } = useRoster([...members, ...contacts]);
  const favorites = useFavorites(editorId);
  const [others, setOthers] = useState(invitable);
  /** true while the add dialog's save is in flight */
  const [saving, setSaving] = useState(false);

  const beats = options(roster.flatMap(beatsOf));
  // places outside the US still get their own option, after the states
  const otherPlaces = options(roster.map((member) => member.city).filter((place) => !usStateOf(place)));
  const hasContacts = roster.some((member) => member.pendingEmail);

  const valuesFor = (field: RosterFilterField) => (field === 'beat' ? beats : [...US_STATE_NAMES, ...otherPlaces]);

  // a beat matches any of the member's beats; a place matches the state it sits in or its exact name
  const matchesConditions = (member: RosterMember) =>
    conditionsMatch(conditions, match, (condition) =>
      condition.field === 'beat'
        ? beatsOf(member).includes(condition.value)
        : matchesLocation(member.city, condition.value)
    );

  const normalizedQuery = query.trim().toLowerCase();
  const matchesStatus = (member: RosterMember) => {
    if (!status) return true;
    if (status === 'invited') return member.pendingEmail === true;
    return !member.pendingEmail && member.status === status;
  };
  const isFavorite = (member: RosterMember) => favorites.ids.includes(member.id);
  const matching = roster.filter((member) => matchesQuery(member, normalizedQuery) && matchesConditions(member));
  const favoritesIn = (list: RosterMember[]) => list.filter(isFavorite);
  // each chip counts what the other filters leave, so the numbers always add up
  const statusCount = (value: RosterStatusFilter) => {
    const pool = favoritesOnly ? favoritesIn(matching) : matching;
    if (!value) return pool.length;
    if (value === 'invited') return pool.filter((member) => member.pendingEmail).length;
    return pool.filter((member) => !member.pendingEmail && member.status === value).length;
  };
  const favoriteCount = favoritesIn(matching.filter(matchesStatus)).length;
  // Relevance uses the search box above; the other sorts ignore it and keep their own order
  const visible = rankBy(
    (favoritesOnly ? favoritesIn(matching) : matching).filter(matchesStatus),
    sort === 'relevance' ? normalizedQuery : '',
    memberRelevanceFields,
    compare(sort)
  );

  const activeFilters = (query.trim() ? 1 : 0) + conditions.length + (status ? 1 : 0) + (favoritesOnly ? 1 : 0);

  const clearFilters = () => {
    setQuery('');
    setConditions([]);
    setMatch('all');
    setStatus('');
    setFavoritesOnly(false);
  };

  const openInvite = () => {
    setPicked([]);
    setEmail('');
    setEmailError('');
    setNotifyOnAdd(false);
    setInviting(true);
  };

  const togglePick = (id: string) =>
    setPicked((list) => (list.includes(id) ? list.filter((value) => value !== id) : [...list, id]));

  /** Replace a card in place, so re-adding the same email cannot duplicate it */
  const upsertRoster = (member: RosterMember) =>
    setRoster((list) =>
      list.some((item) => item.id === member.id)
        ? list.map((item) => (item.id === member.id ? member : item))
        : [...list, member]
    );

  const sendInvites = async () => {
    const chosen = others.filter((member) => picked.includes(member.id));
    const address = email.trim().toLowerCase();

    if (chosen.length === 0 && !address) return;
    if (address && !isValidEmail(address)) {
      setEmailError('Enter a valid email address.');
      return;
    }

    setEmailError('');
    setSaving(true);
    const addedNames: string[] = [];
    let failure: string | null = null;

    try {
      if (chosen.length > 0) {
        const response = await fetch('/api/roster/invites', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ freelancerIds: chosen.map((member) => member.id), notify: notifyOnAdd }),
        });

        const body = (await readJson(response)) as {
          saved?: { freelancerId: string; invitedAt: string }[];
          error?: string;
        } | null;

        if (!response.ok) {
          failure = errorMessage(body, 'Could not add them to your roster right now.');
        } else {
          const savedAt = new Map((body?.saved ?? []).map((row) => [row.freelancerId, row.invitedAt]));
          const added = chosen.map((member) => ({
            ...member,
            invitedAt: savedAt.get(member.id) ?? new Date().toISOString(),
            inviteStatus: (notifyOnAdd ? 'pending' : 'accepted') as RosterInviteStatus,
            notified: notifyOnAdd,
          }));

          // saving is immediate: the freelancer is on the roster whether or not they were told
          setRoster((list) => [...list, ...added]);
          setOthers((list) => list.filter((member) => !picked.includes(member.id)));
          addedNames.push(...added.map((member) => member.name));
        }
      }

      if (address) {
        const response = await fetch('/api/roster/contacts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: address, notify: notifyOnAdd }),
        });

        const body = (await readJson(response)) as {
          contact?: { id: string; email: string; invitedAt: string; notified: boolean };
          member?: { freelancerId: string; invitedAt: string; status: RosterInviteStatus; notified: boolean } | null;
          error?: string;
        } | null;

        if (!response.ok) {
          failure = errorMessage(body, 'Could not add that email right now.');
        } else if (body?.member) {
          const memberId = body.member.freelancerId;
          const existing =
            others.find((member) => member.id === memberId) ?? roster.find((member) => member.id === memberId);
          if (existing) {
            upsertRoster({
              ...existing,
              invitedAt: body.member.invitedAt,
              inviteStatus: body.member.status,
              notified: body.member.notified,
            });
            setOthers((list) => list.filter((member) => member.id !== memberId));
            addedNames.push(existing.name);
          } else {
            showToast('That freelancer is already saved. Refresh to see them.', 'info');
          }
        } else if (body?.member === null) {
          showToast('That email is already on your roster.', 'info');
        } else if (body?.contact) {
          upsertRoster(contactMember(body.contact));
          addedNames.push(address);
          if (notifyOnAdd && !body.contact.notified) {
            failure = 'Saved the email, but the invitation could not be sent.';
          }
        }
      }

      if (addedNames.length > 0) {
        showToast(
          addedNames.length === 1
            ? notifyOnAdd
              ? `Saved ${addedNames[0]} and sent a notification`
              : `Saved ${addedNames[0]} to your roster`
            : notifyOnAdd
              ? `Saved ${addedNames.length} freelancers and sent notifications`
              : `Saved ${addedNames.length} freelancers to your roster`
        );
      }

      if (failure) {
        showToast(failure, 'error');
        if (addedNames.length === 0) return;
      }

      setInviting(false);
    } catch (error) {
      console.error('Could not add freelancers to the roster.', error);
      showToast('Could not add them to your roster right now.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const removeFromRoster = async (member: RosterMember) => {
    setConfirmingId(null);
    if (!(await remove(member))) return;

    // accounts go back to the directory; an email invitation has nowhere to go
    if (member.pendingEmail) return;

    setOthers((list) =>
      [...list, { ...member, invitedAt: undefined, inviteStatus: undefined, notified: undefined }].sort((a, b) =>
        a.name.localeCompare(b.name)
      )
    );
  };

  if (loadFailed) {
    return (
      <main className={styles.main}>
        <p className={styles.notice} role="alert">
          The roster couldn&apos;t be loaded right now. Please try again in a moment.
        </p>
      </main>
    );
  }

  const addCount = picked.length + (email.trim() ? 1 : 0);

  const inviteButton = (
    <button type="button" className={styles.inviteButton} onClick={openInvite}>
      <span aria-hidden="true">+</span> Add freelancers
    </button>
  );

  return (
    <main className={styles.main}>
      <div className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>Your freelancers</p>
          <h1 className={styles.title}>
            Roster
            {roster.length > 0 && (
              <span className={styles.countBadge} aria-label={`${roster.length} on your roster`}>
                {roster.length}
              </span>
            )}
          </h1>
          <p className={styles.description}>Freelancers you&apos;ve saved to work with.</p>
        </div>
        {/* an empty roster has its own button below, so only one shows at a time */}
        {roster.length > 0 && <div className={styles.headingSide}>{inviteButton}</div>}
      </div>

      {roster.length === 0 ? (
        <div className={styles.empty} role="status">
          <h2>No one on your roster yet</h2>
          <p>
            {others.length > 0
              ? 'Save freelancers you work with, and they will show up here with their beats and availability.'
              : 'No freelancers have finished setting up their profile yet. You can still add someone by email, and they will join your roster when they sign up.'}
          </p>
          {inviteButton}
        </div>
      ) : (
        <>
          <section className={styles.panel} aria-label="Filter your roster">
            <div className={styles.filters}>
              <label className={`${styles.filterField} ${styles.searchField}`}>
                Search
                <svg className={styles.searchIcon} width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" fill="none" />
                  <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                <input
                  type="search"
                  placeholder="Name, beat, city or email"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <label className={styles.filterField}>
                Sort by
                <select
                  value={sort}
                  data-default={sort === 'name' || undefined}
                  onChange={(event) => setSort(event.target.value as SortKey)}
                >
                  <option value="name">Name</option>
                  <option value="relevance">Relevance</option>
                  <option value="recent">Recently added</option>
                  <option value="availability">Available first</option>
                </select>
              </label>
            </div>

            <FilterBuilder
              label="Roster filters"
              fields={ROSTER_FILTER_FIELDS}
              valuesFor={valuesFor}
              conditions={conditions}
              match={match}
              onChange={(next, nextMatch) => {
                setConditions(next);
                setMatch(nextMatch);
              }}
            />

            <div className={styles.toolbar}>
              <div className={styles.chipRow}>
                <div className={styles.chips} role="group" aria-label="Roster status">
                  {STATUS_FILTERS.filter((option) => option.value !== 'invited' || hasContacts).map((option) => (
                    <button
                      key={option.label}
                      type="button"
                      aria-pressed={status === option.value}
                      className={`${styles.chip} ${status === option.value ? styles.chipOn : ''}`}
                      onClick={() => setStatus(option.value)}
                    >
                      {option.value && (
                        <span
                          className={`${styles.dot} ${styles[option.value === 'invited' ? 'pending' : option.value]}`}
                          aria-hidden="true"
                        />
                      )}
                      {option.label}
                      <span className={styles.chipCount}>{statusCount(option.value)}</span>
                    </button>
                  ))}
                </div>
                <div className={styles.chips} role="group" aria-label="Favorites">
                  <button
                    type="button"
                    aria-pressed={favoritesOnly}
                    className={`${styles.chip} ${favoritesOnly ? styles.chipOn : ''}`}
                    onClick={() => setFavoritesOnly((on) => !on)}
                  >
                    <HeartIcon filled={favoritesOnly} size={14} />
                    Favorites only
                    <span className={styles.chipCount}>{favoriteCount}</span>
                  </button>
                </div>
              </div>
              <div className={styles.toolbarEnd}>
                <p className={styles.results} role="status">
                  Showing {visible.length} of {roster.length} freelancers
                </p>
                {activeFilters > 0 && (
                  <button type="button" className={styles.clearButton} onClick={clearFilters}>
                    Clear filters ({activeFilters})
                  </button>
                )}
              </div>
            </div>
          </section>

          {visible.length === 0 && (
            <p className={styles.noMatches}>No matches. Try changing or clearing your filters.</p>
          )}

          <ul className={styles.grid}>
            {visible.map((member) => (
              <li key={member.id}>
                <RosterCard
                  member={member}
                  footer={
                    <>
                      <span className={styles.added}>
                        {member.pendingEmail
                          ? `Invited ${member.invitedAt ? formatAdded(member.invitedAt) : ''}`.trim()
                          : member.invitedAt
                            ? `Saved ${formatAdded(member.invitedAt)}`
                            : 'On your roster'}
                      </span>
                      <span className={styles.footerActions}>
                        <Notify member={member} busy={busyId === member.id} onNotify={notify} />
                        {!member.pendingEmail && (
                          <FavoriteButton
                            name={member.name}
                            favorite={isFavorite(member)}
                            onToggle={() => favorites.toggle(member)}
                          />
                        )}
                        {confirmingId === member.id ? (
                          <span className={styles.confirm}>
                            Remove?
                            <button
                              type="button"
                              className={styles.dangerLink}
                              disabled={busyId === member.id}
                              onClick={() => void removeFromRoster(member)}
                            >
                              Yes, remove
                            </button>
                            <button type="button" className={styles.textButton} onClick={() => setConfirmingId(null)}>
                              Cancel
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            className={styles.textButton}
                            aria-label={`Remove ${
                              member.pendingEmail ? (member.email ?? member.name) : member.name
                            } from your roster`}
                            onClick={() => setConfirmingId(member.id)}
                          >
                            Remove
                          </button>
                        )}
                        {!member.pendingEmail && (
                          <ReportButton targetType="account" targetId={member.id} targetLabel={member.name} compact />
                        )}
                      </span>
                    </>
                  }
                />
              </li>
            ))}
          </ul>
        </>
      )}

      {inviting && (
        <Modal
          title="Add to your roster"
          subtitle="Save the freelancers you want to work with. You can remove them any time."
          onClose={() => setInviting(false)}
          footer={
            <>
              <span className={styles.pickedCount} aria-live="polite">
                {picked.length} selected
              </span>
              <div className={styles.modalActions}>
                <button type="button" className={styles.textButton} onClick={() => setInviting(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className={styles.inviteButton}
                  onClick={() => void sendInvites()}
                  disabled={addCount === 0 || saving}
                >
                  {saving ? 'Adding…' : addCount > 0 ? `Add ${addCount} to roster` : 'Add to roster'}
                </button>
              </div>
            </>
          }
        >
          <InvitePicker people={others} picked={picked} onToggle={togglePick} />
          <div className={styles.emailRow}>
            <label className={styles.emailField}>
              <span>Add by email</span>
              <input
                type="email"
                value={email}
                placeholder="name@newsroom.com"
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (emailError) setEmailError('');
                }}
              />
            </label>
            <p className={styles.emailHint}>
              Not on StoryMatch yet? They join your roster now and link up when they sign up.
            </p>
            {emailError && (
              <p className={styles.emailError} role="alert">
                {emailError}
              </p>
            )}
          </div>
          <label className={styles.notifyRow}>
            <input type="checkbox" checked={notifyOnAdd} onChange={(event) => setNotifyOnAdd(event.target.checked)} />
            <span>
              <strong>Notify them</strong>
              <small>
                Optional. They are saved either way. Accounts see it in their dashboard; an email address gets an
                invitation to join StoryMatch.
              </small>
            </span>
          </label>
        </Modal>
      )}
    </main>
  );
}
