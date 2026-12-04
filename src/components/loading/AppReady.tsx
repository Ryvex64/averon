'use client';

import { useLayoutEffect } from 'react';
import { loadingTracker } from '@/lib/loading/client';
import { TASK } from '@/lib/loading/plan';

/**
 * Tells the loading screen that React has hydrated the page, so all of its code is in and running.
 * Also retires a screen whose script never ran (one rendered by a client-side navigation, or a
 * script that failed), which would otherwise cover the page until its CSS fallback timer ran out.
 */
export default function AppReady() {
  useLayoutEffect(() => {
    loadingTracker().done(TASK.app);
    document.querySelectorAll<HTMLElement>('[data-loading-screen]:not([data-live])').forEach((screen) => {
      screen.dataset.phase = 'done';
    });
  }, []);
  return null;
}
