'use client';

import { useEffect, useRef } from 'react';
import { createHorizon } from '@/lib/scene/horizon';
import { runScene } from '@/lib/scene/runner';
import styles from './HorizonCanvas.module.css';

/** The planet's horizon behind the contact panel and footer. Draws only when its size changes. */
export default function HorizonCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    return runScene({
      canvas,
      mode: 'still',
      create: (redraw) => createHorizon(canvas, redraw),
      onReady: () => {
        canvas.dataset.ready = '';
      },
      onFail: () => {
        canvas.dataset.failed = '';
      },
    });
  }, []);

  return <canvas ref={ref} className={styles.horizon} aria-hidden="true" />;
}
