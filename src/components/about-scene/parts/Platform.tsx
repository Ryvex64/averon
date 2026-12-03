'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { PLATFORM } from '@/lib/about-scene/config';
import { lightMaterial } from '@/lib/about-scene/materials';
import { PLATFORM_FRAGMENT, PLATFORM_VERTEX } from '@/lib/about-scene/shaders/platform';
import { useSceneRef, type ShaderMesh } from '../state';

/** The holographic platform under the laptop and cube; the energy pulse's ring races across it. */
export default function Platform() {
  const sceneRef = useSceneRef();
  const meshRef = useRef<ShaderMesh>(null);
  const parts = useMemo(
    () => ({
      geometry: new THREE.CircleGeometry(PLATFORM.radius, 160),
      material: lightMaterial({
        vertexShader: PLATFORM_VERTEX,
        fragmentShader: PLATFORM_FRAGMENT,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 0 },
          uRadius: { value: PLATFORM.radius },
          uShock: { value: 0 },
          uShockAlpha: { value: 0 },
        },
      }),
    }),
    [],
  );

  useEffect(
    () => () => {
      parts.geometry.dispose();
      parts.material.dispose();
    },
    [parts],
  );

  useFrame(() => {
    const u = meshRef.current?.material.uniforms;
    if (!u) return;
    const { time: t, intro, pulse } = sceneRef.current;
    u.uTime.value = t;
    u.uIntensity.value = intro.platform;
    u.uShock.value = pulse.shock;
    u.uShockAlpha.value = pulse.shockAlpha;
  });

  return (
    <mesh
      ref={meshRef}
      geometry={parts.geometry}
      material={parts.material}
      position={[0, PLATFORM.y, 0.4]}
      rotation={[-Math.PI / 2, 0, 0]}
      renderOrder={1}
    />
  );
}
