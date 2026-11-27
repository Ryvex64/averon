import Image from 'next/image';
import type { ReactNode } from 'react';
import { SoonButton } from '@/components/hero/ComingSoon';
import { buttonClass } from '@/components/ui/Button';
import { ArrowRightIcon, SocialIcon } from '@/components/ui/icons';
import { CONTACT, NAV, SOCIAL } from '@/content/site';
import CopyrightYear from './CopyrightYear';
import styles from './Footer.module.css';

/**
 * The end of the page: the "Get In Touch" call to action (#contact) and the footer row.
 * `horizon` is the planet drawn behind them.
 */
export default function Footer({ horizon }: { horizon?: ReactNode }) {
  return (
    <footer className={styles.zone}>
      {horizon}
      <section id="contact" aria-labelledby="contact-title" className={styles.cta}>
        <div className={styles.capsule}>
          <p className={styles.eyebrow}>{CONTACT.eyebrow}</p>
          <h2 id="contact-title" className={styles.title}>
            {CONTACT.lead} <span className={styles.accent}>{CONTACT.accent}</span>
          </h2>
          <p className={styles.body}>{CONTACT.body}</p>
          <SoonButton what="The contact email" className={buttonClass('primary')}>
            {CONTACT.cta}
            <ArrowRightIcon />
          </SoonButton>
        </div>
      </section>

      <div className={styles.row}>
        <a href="#hero" className={styles.logo}>
          <Image src="/images/averon-logo.webp" width={309} height={240} alt="Averon Dev, back to top" unoptimized />
        </a>
        <nav aria-label="Footer">
          <ul className={styles.links}>
            {NAV.map(({ label, href }) => (
              <li key={href}>
                <a href={href}>{label}</a>
              </li>
            ))}
          </ul>
        </nav>
        <ul className={styles.social}>
          {SOCIAL.map(({ id, label }) => (
            <li key={id}>
              <SoonButton what={`The ${label} profile`} className={styles.icon} aria-label={label}>
                <SocialIcon id={id} />
              </SoonButton>
            </li>
          ))}
        </ul>
        <p className={styles.copy}>
          © <CopyrightYear /> Averon Dev. All rights reserved.
        </p>
      </div>
      <p className={styles.credit}>
        Imagery: Earth, NASA · Saturn, NASA/JPL/Space Science Institute · Webb nebulae, NASA, ESA, CSA, STScI · WISE,
        NASA/JPL-Caltech
      </p>
    </footer>
  );
}
