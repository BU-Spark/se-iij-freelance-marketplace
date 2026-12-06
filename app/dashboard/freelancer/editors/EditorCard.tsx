import ReportButton from '../../../components/ReportButton/ReportButton';
import RosterCardLayout from '../../../components/RosterCard/RosterCardLayout';
import type { EditorListing } from '../../../../lib/organization';
import talentStyles from '../../talent/talent.module.css';
import styles from './editors.module.css';

/** One editor in the Editors grid: who they are, which newsroom and desks, and how to reach them */
export default function EditorCard({ editor }: { editor: EditorListing }) {
  const basedIn = editor.location ?? editor.organizationCity;

  return (
    <RosterCardLayout
      name={editor.name}
      meta={editor.jobTitle}
      className={styles.card}
      footer={
        <>
          <a className={talentStyles.toggle} href={`mailto:${editor.email}`}>
            {editor.email}
          </a>
          <ReportButton targetType="account" targetId={editor.id} targetLabel={editor.name} compact />
        </>
      }
    >
      {(editor.organizationName || basedIn) && (
        <dl className={talentStyles.facts}>
          {editor.organizationName && (
            <div>
              <dt>Newsroom</dt>
              <dd>{editor.organizationName}</dd>
            </div>
          )}
          {basedIn && (
            <div>
              <dt>Based in</dt>
              <dd>{basedIn}</dd>
            </div>
          )}
        </dl>
      )}

      {editor.desks.length > 0 && (
        <ul className={talentStyles.chipList} aria-label="Desks">
          {editor.desks.map((desk) => (
            <li key={desk} className={talentStyles.medium}>
              {desk}
            </li>
          ))}
        </ul>
      )}
    </RosterCardLayout>
  );
}
