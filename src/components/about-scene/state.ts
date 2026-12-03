'use client';

import { createContext, useContext, type RefObject } from 'react';
import type * as THREE from 'three';
import { PANELS, RINGS } from '@/lib/about-scene/config';

/**
 * Everything that changes from frame to frame, in one mutable object. It lives in a ref shared
 * through context: parts of the scene read it inside `useFrame` and write the results to their
 * three.js objects (reached through refs too), so animation never re-renders React. GSAP tweens
 * the `intro` and `pulse` values.
 */
export interface SceneState {
  /** Seconds of animation time (stops while paused, never jumps). */
  time: number;
  /** Pointer position over the page, -1 to 1 from the scene's centre: target and eased. */
  pointer: { tx: number; ty: number; x: number; y: number };
  /** Entrance, each value 0 to 1. */
  intro: {
    glass: number;
    edges: number;
    earth: number;
    platform: number;
    laptop: number;
    glow: number;
    rings: { v: number }[];
    panels: { v: number }[];
  };
  /** The recurring energy pulse: a flash through the cube, and a ring racing over the platform. */
  pulse: { flash: number; shock: number; shockAlpha: number };
}

export function createSceneState(): SceneState {
  return {
    time: 0,
    pointer: { tx: 0, ty: 0, x: 0, y: 0 },
    intro: {
      glass: 0,
      edges: 0,
      earth: 0,
      platform: 0,
      laptop: 0,
      glow: 0,
      rings: RINGS.map(() => ({ v: 0 })),
      panels: PANELS.map(() => ({ v: 0 })),
    },
    pulse: { flash: 0, shock: 0, shockAlpha: 0 },
  };
}

export const SceneContext = createContext<RefObject<SceneState> | null>(null);

/** The scene's shared state. Read and write `.current` only inside `useFrame` or effects. */
export function useSceneRef(): RefObject<SceneState> {
  const ref = useContext(SceneContext);
  if (!ref) throw new Error('useSceneRef must be used inside the About scene');
  return ref;
}

/** A mesh or point cloud drawn with one of the scene's shader materials. */
export type ShaderMesh = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
export type ShaderPoints = THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
