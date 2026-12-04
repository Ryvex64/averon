'use client';

import { useEffect, useRef } from 'react';
import cliffs from '@/assets/space/nebula-cliffs.webp';
import hero from '@/assets/space/nebula-hero.webp';
import ridge from '@/assets/space/nebula-ridge.webp';
import { loadingTracker } from '@/lib/loading/client';
import { TASK, TEXTURE } from '@/lib/loading/plan';
import { runScene } from '@/lib/scene/runner';
import { createSky } from '@/lib/scene/sky';
import styles from './SkyCanvas.module.css';

/**
 * The page's one sky, behind the hero and every section: the hero's twinkling stars and Webb nebulae
 * (starless crops of the Cosmic Cliffs, NASA, ESA, CSA, STScI), drifting gently as the page scrolls.
 * Still with reduced motion. Sets `data-sky` on <html> while running, so the hero drops its stand-in
 * backdrop.
 */
export default function SkyCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const root = document.documentElement;
    const stop = runScene({
      canvas,
      mode: 'loop',
      create: (redraw) => createSky(canvas, redraw, { hero: hero.src, cliffs: cliffs.src, ridge: ridge.src }),
      onReady: () => {
        canvas.dataset.ready = '';
        root.dataset.sky = '';
      },
      onFail: () => {
        canvas.dataset.failed = '';
        delete root.dataset.sky;
        // The static star tiles stand in, so the loading screen needn't wait for the sky's parts.
        const tracker = loadingTracker();
        for (const id of [TASK.skyGpu, TEXTURE.nebula.download, TEXTURE.nebula.upload]) tracker.skip(id, 'sky unavailable');
      },
    });
    return () => {
      stop();
      delete root.dataset.sky;
    };
  }, []);

  return <canvas ref={ref} className={styles.sky} aria-hidden="true" />;
}
