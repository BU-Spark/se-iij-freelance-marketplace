import type { ReactNode } from 'react';
import AuthPanel from '../../components/AuthPanel/AuthPanel';
import styles from './organizationSignup.module.css';

type OrgSignupShellProps = {
  eyebrow: string;
  title: string;
  intro?: string;
  children: ReactNode;
};

/** The frame both signup steps share: logo, step label, heading and the page's own form */
export default function OrgSignupShell({ eyebrow, title, intro, children }: OrgSignupShellProps) {
  return (
    <AuthPanel eyebrow={eyebrow} title={title} intro={intro} titleId="org-signup-title" className={styles.panel}>
      {children}
    </AuthPanel>
  );
}
