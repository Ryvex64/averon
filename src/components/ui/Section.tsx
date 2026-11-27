import type { ReactNode } from 'react';
import styles from './Section.module.css';

interface SectionProps {
  id: string;
  /** id of the section's heading */
  labelledBy: string;
  /** `split`: intro left, content right. `mirror`: content left, intro right. */
  layout?: 'split' | 'mirror';
  className?: string;
  /** Decorative layers (nebulae, planets), painted behind the content */
  backdrop?: ReactNode;
  children: ReactNode;
}

/** A page section in the shared container and two-column grid. */
export default function Section({ id, labelledBy, layout = 'split', className, backdrop, children }: SectionProps) {
  return (
    <section id={id} aria-labelledby={labelledBy} className={className ? `${styles.section} ${className}` : styles.section}>
      {backdrop}
      <div className={`${styles.wrap} ${styles[layout]}`}>{children}</div>
    </section>
  );
}
