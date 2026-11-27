import { SoonButton } from '@/components/hero/ComingSoon';
import { EllipsisIcon, TechLogo } from '@/components/ui/icons';
import Section from '@/components/ui/Section';
import SectionIntro from '@/components/ui/SectionIntro';
import { SKILLS } from '@/content/site';
import styles from './Skills.module.css';
import Saturn from './Saturn';

export default function Skills() {
  return (
    <Section id="skills" labelledBy="skills-title" backdrop={<Saturn />}>
      <SectionIntro content={SKILLS} headingId="skills-title" ctaTarget="The skills page" />
      <ul className={styles.grid}>
        {SKILLS.items.map(({ id, name }) => (
          <li key={id} className={styles.tile}>
            <TechLogo id={id} />
            {name}
          </li>
        ))}
        <li>
          <SoonButton what="The full skills list" className={`${styles.tile} ${styles.more}`}>
            <span className={styles.dots}>
              <EllipsisIcon />
            </span>
            More…
          </SoonButton>
        </li>
      </ul>
    </Section>
  );
}
