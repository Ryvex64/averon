'use client';

import { useEffect, useRef } from 'react';
import { createGlobeCube } from '@/lib/hero/holo-cube';
import { runScene } from '@/lib/scene/runner';
import styles from './AboutCube.module.css';

const LAND_MAP = '/images/earth/earth-data-2048.webp';

/**
 * The hero's holographic cube again, holding a small holographic Earth. Turns slowly while it's on
 * screen; a still frame with reduced motion. Marks its slot `data-live` while running, which hides
 * the CSS stand-in.
 */
export default function AboutCube() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const slot = canvas?.parentElement;
    if (!canvas || !slot) return;
    return runScene({
      canvas,
      mode: 'loop',
      create: async (redraw) => {
        const cube = await createGlobeCube(canvas, LAND_MAP, redraw);
        return {
          resize: () => cube.resize(),
          draw: (t) => cube.draw({ t, burst: 0, px: 0, py: 0 }),
          dispose: () => cube.dispose(),
        };
      },
      onReady: () => {
        slot.dataset.live = '';
      },
      onFail: () => {
        delete slot.dataset.live;
      },
    });
  }, []);

  return <canvas ref={ref} className={styles.canvas} aria-hidden="true" />;
}
