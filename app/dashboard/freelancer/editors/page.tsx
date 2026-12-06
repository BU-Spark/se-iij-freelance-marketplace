import { listEditors, type EditorListing } from '../../../../lib/organization';
import rosterStyles from '../../roster/roster.module.css';
import EditorCard from './EditorCard';

export const dynamic = 'force-dynamic';

export default async function EditorsPage() {
  let editors: EditorListing[] = [];
  let failed = false;
  try {
    editors = await listEditors();
  } catch (error) {
    console.error('Failed to load editors.', error);
    failed = true;
  }

  return (
    <div className={rosterStyles.shell}>
      <main className={rosterStyles.main}>
        <header className={rosterStyles.heading}>
          <div>
            <p className={rosterStyles.eyebrow}>Freelancer workspace</p>
            <h1 className={rosterStyles.title}>Editors</h1>
            <p className={rosterStyles.description}>
              The editors on the desk, the newsroom they work for and the beats they commission.
            </p>
          </div>
        </header>

        {failed ? (
          <p role="alert">Editors could not be loaded right now.</p>
        ) : editors.length === 0 ? (
          <div className={rosterStyles.empty} role="status">
            <h2>No editors yet</h2>
            <p>Editors show up here once they finish setting up their profile.</p>
          </div>
        ) : (
          <ul className={rosterStyles.grid}>
            {editors.map((editor) => (
              <li key={editor.id}>
                <EditorCard editor={editor} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
