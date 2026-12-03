import AboutScene from '@/components/about-scene/AboutScene';
import Section from '@/components/ui/Section';
import SectionIntro from '@/components/ui/SectionIntro';
import { ABOUT } from '@/content/site';
import AboutArt from './AboutArt';

export default function About() {
  return (
    <Section id="about" labelledBy="about-title" layout="mirror">
      <AboutScene fallback={<AboutArt />} />
      <SectionIntro content={ABOUT} headingId="about-title" ctaTarget="The full About page" wide />
    </Section>
  );
}
