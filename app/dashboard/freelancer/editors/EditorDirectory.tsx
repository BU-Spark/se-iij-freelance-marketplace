'use client';

import { useMemo, useState } from 'react';
import type { EditorListing } from '../../../../lib/organization';
import { matchesQuery } from '../../../utils/dashboard.utils';
import RosterSearch, { type SearchSuggestion } from '../../roster/RosterSearch';
import rosterStyles from '../../roster/roster.module.css';
import EditorCard from './EditorCard';

/** Every editor, newsroom, desk and city on the page, once each, for the search to offer */
function suggestionsFor(editors: EditorListing[]): SearchSuggestion[] {
  const seen = new Set<string>();
  const list: SearchSuggestion[] = [];
  const add = (value: string | null | undefined, kind: string) => {
    const text = value?.trim();
    if (!text || seen.has(`${kind}:${text.toLowerCase()}`)) return;
    seen.add(`${kind}:${text.toLowerCase()}`);
    list.push({ value: text, kind });
  };

  for (const editor of editors) add(editor.name, 'Editor');
  for (const editor of editors) add(editor.organizationName, 'Newsroom');
  for (const editor of editors) editor.desks.forEach((desk) => add(desk, 'Desk'));
  for (const editor of editors) add(editor.location ?? editor.organizationCity, 'City');
  return list;
}

/** The Editors grid with a search over each editor's name, title, newsroom, city and desks */
export default function EditorDirectory({ editors }: { editors: EditorListing[] }) {
  const [query, setQuery] = useState('');
  const suggestions = useMemo(() => suggestionsFor(editors), [editors]);

  const visible = editors.filter((editor) =>
    matchesQuery(
      query,
      editor.name,
      editor.jobTitle,
      editor.email,
      editor.organizationName ?? '',
      editor.location ?? '',
      editor.organizationCity ?? '',
      ...editor.desks
    )
  );
  const searching = query.trim().length > 0;

  return (
    <>
      <section className={rosterStyles.panel} aria-label="Search editors">
        <div className={rosterStyles.filters}>
          <RosterSearch
            value={query}
            onChange={setQuery}
            placeholder="Name, newsroom, desk or city"
            suggestions={suggestions}
          />
        </div>
        <div className={rosterStyles.toolbar}>
          <div className={rosterStyles.toolbarEnd}>
            <p className={rosterStyles.results} role="status">
              Showing {visible.length} of {editors.length} editors
            </p>
            {searching && (
              <button type="button" className={rosterStyles.clearButton} onClick={() => setQuery('')}>
                Clear search
              </button>
            )}
          </div>
        </div>
      </section>

      {visible.length === 0 ? (
        <p className={rosterStyles.noMatches}>No editors match “{query.trim()}”. Try a different search.</p>
      ) : (
        <ul className={rosterStyles.grid}>
          {visible.map((editor) => (
            <li key={editor.id}>
              <EditorCard editor={editor} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
