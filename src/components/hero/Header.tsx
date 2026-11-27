import Image from 'next/image';
import { SoonButton } from './ComingSoon';
import styles from './hero.module.css';

/** Sections the nav will link to once they exist. */
const SECTIONS = ['Projects', 'Skills', 'Experience', 'About', 'Contact'] as const;

export default function Header() {
  return (
    <header className={`${styles.wrap} ${styles.header}`}>
      <div className={styles.brand}>
        <Image src="/images/averon-logo.webp" width={309} height={240} alt="Averon Dev" loading="eager" unoptimized />
      </div>
      <nav className={styles.nav} aria-label="Sections">
        <button type="button" className={styles.on} aria-current="page">
          Home
        </button>
        {SECTIONS.map((name) => (
          <SoonButton key={name} what={`${name} section`}>
            {name}
          </SoonButton>
        ))}
      </nav>
      <SoonButton what="Contact section" className={`${styles.btn} ${styles.primary}`}>
        Let&apos;s Connect →
      </SoonButton>
    </header>
  );
}
