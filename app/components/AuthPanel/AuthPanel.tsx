import Link from 'next/link';
import type { ReactNode } from 'react';
import IIJLogo from '../IIJLogo/IIJLogo';
import auth from '../../login/login.module.css';

type AuthPanelProps = {
  eyebrow: string;
  title: string;
  /** the paragraph under the heading; omitted when a screen has nothing to add */
  intro?: ReactNode;
  /** id the section's aria-labelledby points at, so each page keeps its own heading id */
  titleId: string;
  /** page-specific classes merged onto the panel (e.g. the organization signup width) */
  className?: string;
  children: ReactNode;
};

/** The frame every sign-in, sign-up and reset screen shares: logo, step label, heading and intro. */
export default function AuthPanel({ eyebrow, title, intro, titleId, className, children }: AuthPanelProps) {
  return (
    <main className={auth.main}>
      <div className={auth.colorBand} aria-hidden="true" />
      <section className={[auth.panel, className].filter(Boolean).join(' ')} aria-labelledby={titleId}>
        <Link href="/" className={auth.brand} aria-label="StoryMatch home">
          <IIJLogo size={92} />
        </Link>
        <p className={auth.eyebrow}>{eyebrow}</p>
        <h1 id={titleId}>{title}</h1>
        {intro && <p className={auth.intro}>{intro}</p>}
        {children}
      </section>
    </main>
  );
}
