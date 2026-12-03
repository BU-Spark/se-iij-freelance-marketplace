import Link from 'next/link';
import { DEFAULT_HOMEPAGE_COPY, getHomepageCopy } from '../lib/homepageCopy';
import { IIJLogo } from './components';
import styles from './page.module.css';

// The team edits this copy from the admin area, so every visit shows what is saved now
export const dynamic = 'force-dynamic';

const FEATURES = [
  { label: 'Post & find assignments', color: 'var(--c-green)' },
  { label: 'Pitch to real editors', color: 'var(--c-amber)' },
  { label: 'Get paid for your work', color: 'var(--c-purple)' },
];

export default async function Home() {
  let copy = DEFAULT_HOMEPAGE_COPY;

  try {
    copy = await getHomepageCopy();
  } catch (error) {
    // A database blip must not take the public welcome page down
    console.error('Could not load the homepage copy, so the built-in text is shown.', error);
  }

  return (
    <main className={styles.main}>
      <div className={styles.blobs} aria-hidden="true">
        <span style={{ background: 'var(--c-green)' }} />
        <span style={{ background: 'var(--c-yellow)' }} />
        <span style={{ background: 'var(--c-pink)' }} />
        <span style={{ background: 'var(--c-sky)' }} />
      </div>

      <section className={styles.hero}>
        <div className={styles.logoWrap}>
          <IIJLogo size={190} />
        </div>

        {copy.eyebrow && <p className={styles.eyebrow}>{copy.eyebrow}</p>}

        <h1 className={styles.title}>
          {copy.headline}
          <br />
          <span className={styles.highlight}>{copy.highlightedLine}</span>
        </h1>

        <p className={styles.subtitle}>{copy.blurb}</p>

        <Link href="/signup" className={styles.cta}>
          <span>Let&apos;s get started</span>
          <span className={styles.arrow} aria-hidden="true">
            →
          </span>
        </Link>

        <p className={styles.loginPrompt}>
          Already have an account? <Link href="/login">Log in</Link>
        </p>

        <ul className={styles.features}>
          {FEATURES.map((f, i) => (
            <li key={f.label} style={{ animationDelay: `${700 + i * 120}ms` }}>
              <span className={styles.dot} style={{ background: f.color }} />
              {f.label}
            </li>
          ))}
        </ul>
      </section>

      <div className={styles.rainbowBar} aria-hidden="true" />
    </main>
  );
}
