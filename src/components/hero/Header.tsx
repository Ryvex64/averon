import Image from 'next/image';
import { ButtonLink } from '@/components/ui/Button';
import { ArrowRightIcon } from '@/components/ui/icons';
import { NAV } from '@/content/site';
import styles from './hero.module.css';

export default function Header() {
  return (
    <header className={`${styles.wrap} ${styles.header}`}>
      <div className={styles.brand}>
        <Image src="/images/averon-logo.webp" width={309} height={240} alt="Averon Dev" loading="eager" unoptimized />
      </div>
      <nav className={styles.nav} aria-label="Sections">
        {NAV.map(({ label, href }, i) => (
          <a key={href} href={href} className={i === 0 ? styles.on : undefined} aria-current={i === 0 ? 'page' : undefined}>
            {label}
          </a>
        ))}
      </nav>
      <ButtonLink href="#contact" variant="primary">
        Let&apos;s Connect
        <ArrowRightIcon />
      </ButtonLink>
    </header>
  );
}
