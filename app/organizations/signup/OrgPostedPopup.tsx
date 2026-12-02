import Modal from '../../components/Modal/Modal';
import auth from '../../login/login.module.css';
import styles from './organizationSignup.module.css';

type OrgPostedPopupProps = {
  name: string;
  onClose: () => void;
};

/** Pops up the moment a newsroom's page is posted */
export default function OrgPostedPopup({ name, onClose }: OrgPostedPopupProps) {
  return (
    <Modal title="Posted successfully" onClose={onClose}>
      <div className={styles.popupBody}>
        <p>{name} has been posted successfully.</p>
        <button type="button" className={auth.submit} onClick={onClose}>
          Done
        </button>
      </div>
    </Modal>
  );
}
