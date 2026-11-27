'use client';

import Image from 'next/image';
import { useEffect, useRef, type ReactNode } from 'react';
import { FLOATS } from '@/lib/hero/config';
import { startHeroEngine } from '@/lib/hero/engine';
import styles from './hero.module.css';

interface HeroSceneProps {
  /** Site header, shown above the main row. */
  header: ReactNode;
  /** Headline, intro and calls to action, shown beside the stage (above it on phones). */
  copy: ReactNode;
  /** Shown across the bottom of the hero, over the Earth. */
  strip: ReactNode;
}

/**
 * The hero section and its animated space stage. Everything that moves is driven by
 * `startHeroEngine`; this component renders the markup and hands the engine its elements.
 */
export default function HeroScene({ header, copy, strip }: HeroSceneProps) {
  const heroRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const spaceRef = useRef<HTMLCanvasElement>(null);
  const holoRef = useRef<HTMLCanvasElement>(null);
  const astroRef = useRef<HTMLImageElement>(null);
  const sparkRef = useRef<HTMLDivElement>(null);
  const floatRefs = useRef<(HTMLImageElement | null)[]>([]);

  useEffect(() => {
    const hero = heroRef.current;
    const stage = stageRef.current;
    const spaceCanvas = spaceRef.current;
    const holoCanvas = holoRef.current;
    const astro = astroRef.current;
    const spark = sparkRef.current;
    const floats = floatRefs.current.filter((el): el is HTMLImageElement => el !== null);
    if (!hero || !stage || !spaceCanvas || !holoCanvas || !astro || !spark || floats.length !== FLOATS.length) return;
    return startHeroEngine({ hero, stage, spaceCanvas, holoCanvas, astro, spark, floats });
  }, []);

  return (
    <section className={styles.hero} id="hero" ref={heroRef}>
      <canvas className={styles.space} ref={spaceRef} aria-hidden="true" />
      {header}
      <div className={`${styles.wrap} ${styles.main}`}>
        {copy}
        <div
          className={styles.stage}
          ref={stageRef}
          role="img"
          aria-label="An astronaut touching a glowing AI cube above a rotating Earth"
        >
          {/* CSS stand-ins, shown only when a WebGL scene cannot start */}
          <div className={`${styles.fallback} ${styles.planet}`} />
          <div className={styles.cube} aria-hidden="true">
            AI
          </div>
          {FLOATS.map((sprite, i) => (
            <Image
              key={i}
              ref={(el) => {
                floatRefs.current[i] = el;
              }}
              className={sprite.edge ? `${styles.float} ${styles.edge}` : styles.float}
              src={sprite.src}
              width={sprite.width}
              height={sprite.height}
              alt=""
              loading="eager"
              unoptimized
              style={{ left: `${sprite.left}%`, top: `${sprite.top}%`, width: `${sprite.size}%` }}
            />
          ))}
          <canvas className={styles.holo} ref={holoRef} aria-hidden="true" />
          <Image
            className={styles.astro}
            ref={astroRef}
            src="/images/astronaut.webp"
            width={890}
            height={672}
            alt=""
            loading="eager"
            fetchPriority="high"
            unoptimized
          />
          <div className={styles.spark} ref={sparkRef} />
        </div>
      </div>
      {strip}
    </section>
  );
}
