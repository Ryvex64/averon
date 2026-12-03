'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { SceneQuality } from '@/lib/about-scene/capability';
import { CUBE, EARTH, hover } from '@/lib/about-scene/config';
import { lightMaterial, rawTexture } from '@/lib/about-scene/materials';
import { WORLD_VERTEX } from '@/lib/about-scene/shaders/common';
import { ATMOSPHERE_FRAGMENT, ATMOSPHERE_VERTEX, EARTH_FRAGMENT } from '@/lib/about-scene/shaders/earth';
import { useSceneRef, type ShaderMesh } from '../state';

/** The atmosphere's shell, relative to the planet's radius. */
const SHELL = 1.13;

/** How long the maps take to fade in over the plain globe, ms. */
const MAPS_FADE = 900;

function build(quality: SceneQuality, anisotropy: number) {
  const [w, h] = quality === 'high' ? [96, 64] : [64, 40];
  const map = () => {
    const t = rawTexture(new THREE.Texture());
    t.wrapS = THREE.RepeatWrapping;
    t.anisotropy = Math.min(8, anisotropy);
    return t;
  };
  const color = map();
  const data = map();
  const surface = new THREE.ShaderMaterial({
    vertexShader: WORLD_VERTEX,
    fragmentShader: EARTH_FRAGMENT,
    uniforms: {
      uColor: { value: color },
      uData: { value: data },
      uMaps: { value: 0 },
      uSun: { value: new THREE.Vector3(...EARTH.sun).normalize() },
      uPulse: { value: 0 },
    },
  });
  // inside the glass: drawn with the Earth, so the cube refracts both together
  const atmosphere = lightMaterial({
    vertexShader: ATMOSPHERE_VERTEX,
    fragmentShader: ATMOSPHERE_FRAGMENT,
    side: THREE.BackSide,
    behindGlass: true,
    uniforms: { uIntensity: { value: 0 }, uLimb: { value: Math.sqrt(1 - 1 / (SHELL * SHELL)) } },
  });
  return {
    sphere: new THREE.SphereGeometry(EARTH.radius, w, h),
    shell: new THREE.SphereGeometry(EARTH.radius * SHELL, 64, 40),
    color,
    data,
    surface,
    atmosphere,
  };
}

/**
 * Decodes an image off the main thread, then hands it to `texture`, shrunk to `maxWidth` when
 * it's wider (a small globe on a phone doesn't need the full map, and it saves GPU memory).
 */
async function load(texture: THREE.Texture, url: string, maxWidth: number) {
  const image = new Image();
  image.decoding = 'async';
  image.src = url;
  await image.decode();
  if (image.naturalWidth <= maxWidth) {
    texture.image = image;
  } else {
    const canvas = document.createElement('canvas');
    canvas.width = maxWidth;
    canvas.height = Math.round((maxWidth * image.naturalHeight) / image.naturalWidth);
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    texture.image = canvas;
  }
  texture.needsUpdate = true;
}

/**
 * The Earth floating in the cube, turning on its tilted axis, with an atmosphere around it. It's a
 * plain blue globe until the maps arrive, then they fade in (they're the hero's maps, so usually
 * already cached).
 */
export default function Earth({ quality }: { quality: SceneQuality }) {
  const sceneRef = useSceneRef();
  const holderRef = useRef<THREE.Group>(null);
  const surfaceRef = useRef<ShaderMesh>(null);
  const airRef = useRef<ShaderMesh>(null);
  const loadedAtRef = useRef<number | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  const anisotropy = useThree((s) => s.gl.capabilities.getMaxAnisotropy());
  const parts = useMemo(() => build(quality, anisotropy), [quality, anisotropy]);

  useEffect(() => {
    let cancelled = false;
    const maxWidth = quality === 'high' ? 2048 : 1024;
    Promise.all([load(parts.color, EARTH.maps.color, maxWidth), load(parts.data, EARTH.maps.data, maxWidth)])
      .then(() => {
        if (cancelled) return;
        loadedAtRef.current = performance.now();
        invalidate();
      })
      .catch(() => {
        // keep the plain globe if a map can't be loaded
      });
    return () => {
      cancelled = true;
      for (const p of Object.values(parts)) p.dispose();
    };
  }, [parts, quality, invalidate]);

  useFrame(() => {
    const { time: t, intro, pulse } = sceneRef.current;
    const holder = holderRef.current;
    if (holder) {
      holder.scale.setScalar(Math.max(intro.earth, 0.0001));
      // moves with the cube, so it stays exactly centred in the glass
      holder.position.y = CUBE.center[1] + hover(t);
    }
    const surface = surfaceRef.current;
    if (surface) {
      surface.rotation.y = t * 0.16 + 2.2;
      const loadedAt = loadedAtRef.current;
      const k = loadedAt === null ? 0 : Math.min(1, (performance.now() - loadedAt) / MAPS_FADE);
      surface.material.uniforms.uMaps.value = k * k * (3 - 2 * k);
      surface.material.uniforms.uPulse.value = pulse.flash;
      // keep drawing until the maps have faded in, even when only drawing on demand
      if (loadedAt !== null && k < 1) invalidate();
    }
    const air = airRef.current;
    if (air) air.material.uniforms.uIntensity.value = intro.earth * (0.85 + pulse.flash * 0.6);
  });

  return (
    <group ref={holderRef} position={CUBE.center}>
      <group rotation={[0, 0, EARTH.tilt]}>
        <mesh ref={surfaceRef} geometry={parts.sphere} material={parts.surface} />
      </group>
      <mesh ref={airRef} geometry={parts.shell} material={parts.atmosphere} renderOrder={1} />
    </group>
  );
}
