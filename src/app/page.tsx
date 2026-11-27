import { ComingSoonProvider } from '@/components/hero/ComingSoon';
import Header from '@/components/hero/Header';
import HeroCopy from '@/components/hero/HeroCopy';
import HeroScene from '@/components/hero/HeroScene';

export default function Home() {
  return (
    <main>
      <ComingSoonProvider>
        {/* Header and copy are Server Components passed into the client-side scene */}
        <HeroScene header={<Header />} copy={<HeroCopy />} />
      </ComingSoonProvider>
    </main>
  );
}
