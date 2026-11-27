import Section from '@/components/ui/Section';
import SectionIntro from '@/components/ui/SectionIntro';
import { TESTIMONIALS } from '@/content/site';
import TestimonialCarousel from './TestimonialCarousel';

export default function Testimonials() {
  return (
    <Section id="testimonials" labelledBy="testimonials-title">
      <SectionIntro content={TESTIMONIALS} headingId="testimonials-title" ctaTarget="More testimonials" />
      <TestimonialCarousel items={TESTIMONIALS.items} />
    </Section>
  );
}
