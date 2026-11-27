import { TechLogo } from '@/components/ui/icons';
import { TECH_STACK } from '@/content/site';
import styles from './TechStrip.module.css';

/** The "Tech Stack I Work With" strip at the bottom of the hero. */
export default function TechStrip() {
  return (
    <div className={styles.strip}>
      <p className={styles.label} id="tech-stack-label">
        Tech Stack I Work With
      </p>
      <ul className={styles.items} aria-labelledby="tech-stack-label">
        {TECH_STACK.map(({ id, name }) => (
          <li key={id}>
            <TechLogo id={id} />
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}
