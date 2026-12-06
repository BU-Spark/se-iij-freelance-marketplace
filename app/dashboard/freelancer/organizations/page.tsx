import { listOrganizationPages } from '../../../../lib/organizationPages';
import rosterStyles from '../../roster/roster.module.css';
import type { OrgProfile } from './constants';
import OrganizationGrid from './OrganizationGrid';

export const dynamic = 'force-dynamic';

export default async function OrganizationsPage() {
  let posted: OrgProfile[] = [];
  let failed = false;
  try {
    posted = await listOrganizationPages();
  } catch (error) {
    console.error('Failed to load posted organizations.', error);
    failed = true;
  }

  return (
    <div className={rosterStyles.shell}>
      <main className={rosterStyles.main}>
        <header className={rosterStyles.heading}>
          <div>
            <p className={rosterStyles.eyebrow}>Freelancer workspace</p>
            <h1 className={rosterStyles.title}>Organizations</h1>
            <p className={rosterStyles.description}>
              Newsrooms on the desk, what they cover, what they pay and whether their work is local, US only or global.
            </p>
          </div>
        </header>

        {failed && <p role="alert">Organizations could not be loaded right now.</p>}

        {posted.length > 0 ? (
          <OrganizationGrid orgs={posted} />
        ) : (
          !failed && (
            <div className={rosterStyles.empty} role="status">
              <h2>No organizations yet</h2>
              <p>Newsrooms appear here once they post their page through organization signup.</p>
            </div>
          )
        )}
      </main>
    </div>
  );
}
