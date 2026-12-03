'use client';

import { PerformanceMonitor } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { detectQuality } from '@/lib/about-scene/capability';
import { CAMERA } from '@/lib/about-scene/config';
import Ambience from './parts/Ambience';
import Director from './parts/Director';
import Earth from './parts/Earth';
import HoloCube from './parts/HoloCube';
import HoloPanels from './parts/HoloPanels';
import Laptop from './parts/Laptop';
import OrbitRings from './parts/OrbitRings';
import Platform from './parts/Platform';
import { CameraRig, Lighting, ReadySignal, TransmissionScale } from './parts/Stagecraft';
import { createSceneState, SceneContext, type SceneState } from './state';

export interface SceneCanvasProps {
  /** The scene is on screen: animate. Otherwise it only redraws when something changes. */
  active: boolean;
  /** Reduced motion: one finished, motionless frame. */
  still: boolean;
  /** The element the pointer parallax is measured from. */
  anchorRef: RefObject<HTMLElement | null>;
  /** The first frame is on screen. */
  onReady(): void;
  /** The scene can't go on (its WebGL context was lost). */
  onFail(error: unknown): void;
}

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/**
 * The About scene's canvas: React Three Fiber with a transparent background (the page's sky shows
 * through), a pixel ratio the performance monitor lowers when frames run slow, and a render loop
 * that runs only while the scene is on screen and motion is welcome.
 */
export default function SceneCanvas({ active, still, anchorRef, onReady, onFail }: SceneCanvasProps) {
  const [quality] = useState(detectQuality);
  const [range] = useState(() => {
    const max = Math.min(window.devicePixelRatio || 1, quality === 'high' ? 2 : 1.5);
    return { min: Math.min(1, max), max };
  });
  const [dpr, setDpr] = useState(range.max);
  const sceneRef = useRef<SceneState | null>(null);
  if (sceneRef.current === null) sceneRef.current = createSceneState();
  const onFailRef = useRef(onFail);

  useEffect(() => {
    onFailRef.current = onFail;
  }, [onFail]);

  // Pointer parallax, measured from the scene's centre across the whole viewport, so the scene
  // responds wherever the pointer is on the page. Mouse and pen only; nothing to follow on touch.
  useEffect(() => {
    const state = sceneRef.current;
    if (still || !state || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const { pointer } = state;
    const onMove = (e: PointerEvent) => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const r = anchor.getBoundingClientRect();
      pointer.tx = clamp((e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2));
      pointer.ty = clamp((e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2));
    };
    const onLeave = () => {
      pointer.tx = pointer.ty = 0;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      onLeave();
    };
  }, [still, anchorRef]);

  return (
    <Canvas
      dpr={dpr}
      frameloop={active && !still ? 'always' : 'demand'}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', stencil: false }}
      camera={{ fov: CAMERA.fov, position: [...CAMERA.position], near: 0.1, far: 80 }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        // Reading back shader logs stalls compiles, and on Windows it reports harmless driver notes
        // about three's own environment-map shaders. Development builds still check.
        gl.debug.checkShaderErrors = process.env.NODE_ENV !== 'production';
        // no attempt to restore: the fallback takes over
        gl.domElement.addEventListener('webglcontextlost', () => onFailRef.current(new Error('WebGL context lost')), { once: true });
      }}
      style={{ pointerEvents: 'none' }}
    >
      <PerformanceMonitor
        factor={1}
        flipflops={3}
        onChange={({ factor }) => setDpr(Math.round((range.min + (range.max - range.min) * factor) * 4) / 4)}
        onFallback={() => setDpr(range.min)}
      />
      <SceneContext.Provider value={sceneRef as RefObject<SceneState>}>
        <Director active={active} still={still} />
        <CameraRig />
        <Lighting />
        <TransmissionScale />
        <Ambience quality={quality} />
        <Platform />
        <HoloCube />
        <Earth quality={quality} />
        <OrbitRings quality={quality} />
        <HoloPanels quality={quality} />
        <Laptop />
        <ReadySignal onReady={onReady} />
      </SceneContext.Provider>
    </Canvas>
  );
}
