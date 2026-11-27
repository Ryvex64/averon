import Image from 'next/image';
import { SoonButton } from '@/components/hero/ComingSoon';
import { ArrowRightIcon } from '@/components/ui/icons';
import Section from '@/components/ui/Section';
import SectionIntro from '@/components/ui/SectionIntro';
import { PROJECTS } from '@/content/site';
import styles from './Projects.module.css';

export default function Projects() {
  return (
    <Section id="projects" labelledBy="projects-title">
      <SectionIntro content={PROJECTS} headingId="projects-title" ctaTarget="The full projects list" />
      <ul className={styles.grid}>
        {PROJECTS.items.map((project, i) => (
          <li key={project.title} className={styles.card}>
            {project.image ? (
              <Image src={project.image} alt="" className={styles.image} unoptimized />
            ) : (
              <div className={`${styles.image} ${styles.placeholder}`} data-variant={i % 4} />
            )}
            <div className={styles.meta}>
              <h3 className={styles.title}>{project.title}</h3>
              <p className={styles.category}>{project.category}</p>
            </div>
            <SoonButton what={`The ${project.title} case study`} className={styles.go} aria-label={`Open ${project.title}`}>
              <ArrowRightIcon />
            </SoonButton>
          </li>
        ))}
      </ul>
    </Section>
  );
}
