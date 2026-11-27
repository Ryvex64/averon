import Section from '@/components/ui/Section';
import SectionIntro from '@/components/ui/SectionIntro';
import { ABOUT } from '@/content/site';
import AboutArt from './AboutArt';
import AboutCube from './AboutCube';

export default function About() {
  return (
    <Section id="about" labelledBy="about-title" layout="mirror">
      <AboutArt cube={<AboutCube />} />
      <SectionIntro content={ABOUT} headingId="about-title" ctaTarget="The full About page" wide />
    </Section>
  );
}
