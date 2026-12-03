import { getHomepageCopy, type HomepageCopy } from '../../../lib/homepageCopy';
import AdminLoadError from '../components/AdminLoadError';
import HomepageForm from './HomepageForm';

// A copy saved a moment ago has to show up on the next visit
export const dynamic = 'force-dynamic';

/** The welcome copy on the public homepage; a load failure is reported rather than edited blind. */
export default async function HomepagePage() {
  let copy: HomepageCopy | null = null;

  try {
    copy = await getHomepageCopy();
  } catch (error) {
    console.error('Failed to load the homepage copy.', error);
  }

  if (!copy) {
    return <AdminLoadError what="the homepage copy" />;
  }

  return <HomepageForm copy={copy} />;
}
