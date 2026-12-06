'use client';

import { useId, useState, type KeyboardEvent } from 'react';
import tagStyles from '../../components/TagInput/TagInput.module.css';
import styles from './roster.module.css';

/** Something the search can complete to, with what kind of thing it is */
export type SearchSuggestion = { value: string; kind: string };

type RosterSearchProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** offered under the field as the person types; picking one fills in the search */
  suggestions?: SearchSuggestion[];
};

/** More than this and the list stops being a shortcut */
const MAX_SUGGESTIONS = 8;

/** The labelled search field at the top of a roster-style filter panel, shared by the Roster and Editors pages */
export default function RosterSearch({ value, onChange, placeholder, suggestions }: RosterSearchProps) {
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const id = useId();
  const listId = `${id}-options`;

  const query = value.trim().toLowerCase();
  // nothing typed means nothing to complete, and the exact text already in the box is not offered back
  const matches = query
    ? (suggestions ?? [])
        .filter((option) => option.value.toLowerCase().includes(query) && option.value.toLowerCase() !== query)
        .slice(0, MAX_SUGGESTIONS)
    : [];
  const showSuggestions = open && matches.length > 0;

  const pick = (option: SearchSuggestion) => {
    onChange(option.value);
    setOpen(false);
    setHighlighted(-1);
  };

  const onKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (showSuggestions && event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlighted((i) => (i + 1) % matches.length);
    } else if (showSuggestions && event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlighted((i) => (i <= 0 ? matches.length - 1 : i - 1));
    } else if (showSuggestions && event.key === 'Enter' && highlighted >= 0) {
      event.preventDefault();
      pick(matches[highlighted]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className={`${styles.filterField} ${styles.searchField}`}>
      <label htmlFor={id}>Search</label>
      <svg className={styles.searchIcon} width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" fill="none" />
        <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <input
        id={id}
        type="search"
        placeholder={placeholder}
        value={value}
        autoComplete="off"
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
          setHighlighted(-1);
        }}
        onKeyDown={onKey}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          setHighlighted(-1);
        }}
        role={suggestions ? 'combobox' : undefined}
        aria-expanded={suggestions ? showSuggestions : undefined}
        aria-controls={showSuggestions ? listId : undefined}
        aria-autocomplete={suggestions ? 'list' : undefined}
        aria-activedescendant={showSuggestions && highlighted >= 0 ? `${listId}-${highlighted}` : undefined}
      />
      {showSuggestions && (
        <ul className={`${tagStyles.suggestions} ${styles.searchSuggestions}`} id={listId} role="listbox">
          {matches.map((option, i) => (
            <li
              key={`${option.kind}-${option.value}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === highlighted}
              className={`${tagStyles.suggestion} ${styles.searchSuggestion}`}
              // keep the focus in the input, so the click below still lands
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(option)}
            >
              <span>{option.value}</span>
              <span className={styles.suggestionKind}>{option.kind}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
