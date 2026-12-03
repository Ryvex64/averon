'use client';

import { useFrame } from '@react-three/fiber';
import gsap from 'gsap';
import { useEffect, useRef } from 'react';
import { useSceneRef, type SceneState } from '../state';

/** A still frame's moment in the loop, chosen for a good pose. */
const STILL_TIME = 6;

/** When the pulses start, in seconds into the entrance. */
const PULSES_FROM = 2.6;

/** The entrance: glow, edges and glass first, then the Earth, rings, platform, laptop and screens. */
function entrance({ intro: v }: SceneState) {
  return gsap
    .timeline({ paused: true, defaults: { ease: 'power3.out' } })
    .to(v, { glow: 1, duration: 1.6, ease: 'power2.out' }, 0)
    .to(v, { edges: 1, duration: 1.1 }, 0.1)
    .to(v, { glass: 1, duration: 1.4 }, 0.35)
    .to(v, { earth: 1, duration: 1.5, ease: 'back.out(1.4)' }, 0.5)
    .to(v.rings, { v: 1, duration: 1.8, ease: 'power2.inOut', stagger: 0.16 }, 0.55)
    .to(v, { platform: 1, duration: 1.4 }, 0.7)
    .to(v, { laptop: 1, duration: 1.4 }, 0.85)
    .to(v.panels, { v: 1, duration: 0.9, stagger: { each: 0.09, from: 'center' } }, 1.0);
}

/** Every few seconds: a flash through the cube, then a ring racing out over the platform. */
function energyPulse({ pulse: p }: SceneState) {
  return gsap
    .timeline({ paused: true, repeat: -1, repeatDelay: 4.2 })
    .set(p, { shock: 0, shockAlpha: 0 })
    .to(p, { flash: 1, duration: 0.22, ease: 'power2.out' })
    .to(p, { flash: 0, duration: 1.3, ease: 'power3.in' })
    .to(p, { shockAlpha: 1, duration: 0.15, ease: 'none' }, 0.12)
    .to(p, { shock: 1, duration: 2.2, ease: 'power2.out' }, 0.12)
    .to(p, { shockAlpha: 0, duration: 1.6, ease: 'power1.in' }, 0.75);
}

interface DirectorProps {
  /** The scene is on screen. The entrance starts the first time it is. */
  active: boolean;
  /** Show everything finished, in one motionless frame (reduced motion). */
  still: boolean;
}

/**
 * Runs the scene's clock and its choreography. GSAP builds two paused timelines (the entrance and
 * the recurring energy pulse); this component plays them by setting their time from the scene's
 * own clock, so they stay in step with the render loop and pause with it.
 */
export default function Director({ active, still }: DirectorProps) {
  const sceneRef = useSceneRef();
  const timelinesRef = useRef<{ intro: gsap.core.Timeline; pulse: gsap.core.Timeline } | null>(null);
  const startedRef = useRef(false);
  const introTimeRef = useRef(0);

  useEffect(() => {
    const intro = entrance(sceneRef.current);
    const pulse = energyPulse(sceneRef.current);
    timelinesRef.current = { intro, pulse };
    return () => {
      intro.kill();
      pulse.kill();
      timelinesRef.current = null;
    };
  }, [sceneRef]);

  useEffect(() => {
    if (active) startedRef.current = true;
  }, [active]);

  useFrame((_, delta) => {
    const tl = timelinesRef.current;
    const s = sceneRef.current;
    if (!tl) return;
    if (still) {
      s.time = STILL_TIME;
      tl.intro.progress(1);
      tl.pulse.progress(0);
      s.pointer.x = s.pointer.y = 0;
      // counts as having played: if motion is allowed later, carry on from here, no replay
      startedRef.current = true;
      introTimeRef.current = Math.max(introTimeRef.current, tl.intro.duration());
      return;
    }
    // A long gap (the tab was hidden, or the scene was paused off screen) doesn't jump ahead.
    const dt = Math.min(delta, 1 / 20);
    s.time += dt;
    if (startedRef.current) {
      introTimeRef.current += dt;
      tl.intro.time(introTimeRef.current);
      if (introTimeRef.current > PULSES_FROM) tl.pulse.totalTime(introTimeRef.current - PULSES_FROM);
    }
    const k = 1 - Math.exp(-dt * 2.6);
    s.pointer.x += (s.pointer.tx - s.pointer.x) * k;
    s.pointer.y += (s.pointer.ty - s.pointer.y) * k;
  }, -2);

  return null;
}
