import type { OrgDetails } from './orgSignup';
import OrgPagePreview from './OrgPagePreview';
import auth from '../../login/login.module.css';
import styles from './organizationSignup.module.css';

type OrgSignupDoneProps = {
  data: OrgDetails;
  onEdit: () => void;
};

/** Shown once the server has saved the page */
export default function OrgSignupDone({ data, onEdit }: OrgSignupDoneProps) {
  return (
    <div className={styles.done}>
      <p role="status" className={auth.intro}>
        {data.name.trim()} has been posted successfully.
      </p>
      <OrgPagePreview data={data} />
      <button type="button" className={auth.submit} onClick={onEdit}>
        Edit details
      </button>
    </div>
  );
}
