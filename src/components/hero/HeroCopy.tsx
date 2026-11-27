import { SoonButton } from './ComingSoon';
import styles from './hero.module.css';

export default function HeroCopy() {
  return (
    <div className={styles.copy}>
      <div className={styles.hello}>HELLO, I&apos;M AVERON</div>
      <h1 className={styles.title}>
        <span>
          Building <span className={styles.g1}>Intelligent</span>
        </span>
        <span>Solutions for a</span>
        <span className={styles.g2}>Smarter Tomorrow.</span>
      </h1>
      <ul className={styles.roles}>
        <li>AI Engineer</li>
        <li>Full-Stack Developer</li>
        <li>Mobile App Developer</li>
      </ul>
      <p className={styles.lead}>
        I transform ambitious ideas into intelligent digital products through AI, modern web technologies, and
        cross-platform mobile experiences.
      </p>
      <div className={styles.row}>
        <SoonButton what="Projects section" className={`${styles.btn} ${styles.primary}`}>
          Explore My Work →
        </SoonButton>
        <SoonButton what="Resume link" className={styles.btn}>
          Download Resume
        </SoonButton>
      </div>
    </div>
  );
}
