import Image from 'next/image';
import saturn from '@/assets/space/saturn.webp';
import styles from './Saturn.module.css';

/*
 * Saturn beside the skill tiles: Cassini's portrait PIA06193 (NASA/JPL/Space Science Institute),
 * mirrored so its lit side faces the page. It scrolls with the section, in front of the page's
 * drifting sky (the nebulae belong to the sky: see lib/scene/sky.ts). Statically imported, so it's
 * served with a hashed name and long-lived caching.
 */
export default function Saturn() {
  return <Image src={saturn} alt="" className={styles.planet} unoptimized />;
}
