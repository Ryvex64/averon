'use client';

import dynamic from 'next/dynamic';
import { Component, useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { canRunWebGL2 } from '@/lib/about-scene/capability';
import { afterLoadingScreen } from '@/lib/loading/client';
import styles from './AboutScene.module.css';

// three.js and the scene load only when the scene is about to be seen, never on the server
const SceneCanvas = dynamic(() => import('./SceneCanvas'), { ssr: false });

/** `idle` until near the viewport; `loading` while the 3D scene starts; `live` once it's drawn. */
type Status = 'idle' | 'loading' | 'live' | 'failed';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/** Catches a scene that throws while rendering (WebGL failing part-way), so the fallback stays. */
class SceneBoundary extends Component<{ onError(error: unknown): void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    this.props.onError(error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export interface AboutSceneProps {
  /**
   * Shown until the 3D scene's first frame is drawn, and instead of it where WebGL can't run (or
   * runs only in software). Should fill the scene's box.
   */
  fallback?: ReactNode;
  /** What the scene shows, for assistive technology. */
  label?: string;
  className?: string;
}

/**
 * The About section's interactive 3D centrepiece: a glass cube holding a turning Earth, ringed by
 * neon orbits and floating dashboards, above a laptop on a holographic platform.
 *
 * Keeps its proportions at every width. The 3D code is loaded and built only once the scene comes
 * within half a screen of the viewport, renders only while on screen, follows the pointer for
 * parallax, and shows one still frame when reduced motion is requested. Without WebGL 2 (or with a
 * lost context) the `fallback` stays.
 */
export default function AboutScene({
  fallback,
  label = 'A glass cube holding a turning Earth, circled by neon orbits and floating dashboards, above a laptop',
  className,
}: AboutSceneProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [active, setActive] = useState(false);
  const still = useSyncExternalStore(subscribeReducedMotion, () => window.matchMedia(REDUCED_MOTION).matches, () => false);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let unmounted = false;
    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        near.disconnect();
        // Not part of the first screen: start once the loading screen has gone, so three.js
        // doesn't compete with the downloads the first screen is waiting for.
        void afterLoadingScreen().then(() => {
          if (!unmounted) setStatus((s) => (s === 'idle' ? (canRunWebGL2() ? 'loading' : 'failed') : s));
        });
      },
      { rootMargin: '50% 0px' },
    );
    // Only real overlap counts: a box just touching the viewport's edge isn't on screen.
    const seen = new IntersectionObserver((entries) => setActive(entries[entries.length - 1].isIntersecting), { rootMargin: '-1px 0px' });
    near.observe(root);
    seen.observe(root);
    return () => {
      unmounted = true;
      near.disconnect();
      seen.disconnect();
    };
  }, []);

  const onReady = useCallback(() => setStatus((s) => (s === 'loading' ? 'live' : s)), []);
  const onFail = useCallback((error: unknown) => {
    console.warn('About scene:', error);
    setStatus('failed');
  }, []);

  return (
    <div
      ref={rootRef}
      className={className ? `${styles.scene} ${className}` : styles.scene}
      data-about-scene=""
      data-state={status}
      role="img"
      aria-label={label}
    >
      <div className={styles.fallback} aria-hidden="true">
        {fallback}
      </div>
      {(status === 'loading' || status === 'live') && (
        <div className={styles.stage} aria-hidden="true">
          <SceneBoundary onError={onFail}>
            <SceneCanvas active={active} still={still} anchorRef={rootRef} onReady={onReady} onFail={onFail} />
          </SceneBoundary>
        </div>
      )}
    </div>
  );
}
