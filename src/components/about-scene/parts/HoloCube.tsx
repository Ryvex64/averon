'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CUBE, hover } from '@/lib/about-scene/config';
import { cubeEdgesGeometry } from '@/lib/about-scene/geometry';
import { createGlassMaterial, GLASS_TINT } from '@/lib/about-scene/glass';
import { lightMaterial } from '@/lib/about-scene/materials';
import { GLASS_LIGHT_FRAGMENT, GLASS_LIGHT_VERTEX } from '@/lib/about-scene/shaders/glass';
import { NEON_FRAGMENT, NEON_VERTEX } from '@/lib/about-scene/shaders/neon';
import { SPRITE_FRAGMENT, SPRITE_VERTEX } from '@/lib/about-scene/shaders/sprites';
import { useSceneRef, type ShaderMesh, type ShaderPoints } from '../state';

const FOCUS = new THREE.Vector3(...CUBE.center);
const CLEAR = new THREE.Color('#ffffff');

type GlassMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;

function build() {
  const edges = cubeEdgesGeometry(CUBE.size, CUBE.edge);
  const neon = lightMaterial({
    vertexShader: NEON_VERTEX,
    fragmentShader: NEON_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uCore: { value: 0.09 },
      uGlow: { value: 0.55 },
      uHalo: { value: 0.5 },
      uHue: { value: -0.06 },
      uSpread: { value: 1.5 },
      uFlow: { value: 1.2 },
      uFlowSpeed: { value: 2.2 },
      uFlowScale: { value: 5 },
      uComets: { value: 0 },
      uCometSpeed: { value: 0 },
      uReveal: { value: 0 },
      uFocus: { value: FOCUS },
      uBackDim: { value: 0.45 },
    },
  });

  // a small star-shaped glint on each corner
  const h = CUBE.size / 2;
  const corners: number[] = [];
  for (const x of [-h, h]) for (const y of [-h, h]) for (const z of [-h, h]) corners.push(x, y, z);
  const flareGeometry = new THREE.BufferGeometry();
  flareGeometry.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  flareGeometry.setAttribute('aSize', new THREE.Float32BufferAttribute([0.42, 0.34, 0.5, 0.36, 0.36, 0.45, 0.4, 0.55], 1));
  flareGeometry.setAttribute('aSeed', new THREE.Float32BufferAttribute([0.1, 0.7, 0.3, 0.9, 0.5, 0.2, 0.8, 0.4], 1));
  const tints = [0.55, 0.85, 1.0, 0.65, 0.7, 1.0, 0.95, 0.8, 1.0, 0.82, 0.92, 1.0, 0.95, 0.75, 1.0, 0.7, 0.88, 1.0, 0.9, 0.8, 1.0, 0.85, 0.92, 1.0];
  flareGeometry.setAttribute('aColor', new THREE.Float32BufferAttribute(tints, 3));
  const flares = lightMaterial({
    vertexShader: SPRITE_VERTEX,
    fragmentShader: SPRITE_FRAGMENT,
    defines: { FLARE: '' },
    uniforms: { uTime: { value: 0 }, uViewport: { value: 1 }, uIntensity: { value: 0 } },
  });

  return {
    glassGeometry: new RoundedBoxGeometry(CUBE.size, CUBE.size, CUBE.size, 5, CUBE.bevel),
    glass: createGlassMaterial(),
    glassLight: lightMaterial({
      vertexShader: GLASS_LIGHT_VERTEX,
      fragmentShader: GLASS_LIGHT_FRAGMENT,
      uniforms: { uTime: { value: 0 }, uIntensity: { value: 0 }, uPulse: { value: 0 } },
    }),
    edges,
    neon,
    flareGeometry,
    flares,
  };
}

/**
 * The glass cube: a solid block with rounded edges that refracts the Earth inside it (and what's
 * behind it), reflects the scene's neon, and carries a soft cyan-to-violet glow along its edges.
 * It turns slowly about its vertical axis, rocks about its horizontal one, and hovers.
 */
export default function HoloCube() {
  const sceneRef = useSceneRef();
  const floatRef = useRef<THREE.Group>(null);
  const spinRef = useRef<THREE.Group>(null);
  const glassRef = useRef<GlassMesh>(null);
  const glassLightRef = useRef<ShaderMesh>(null);
  const edgesRef = useRef<ShaderMesh>(null);
  const flaresRef = useRef<ShaderPoints>(null);
  const parts = useMemo(() => build(), []);
  const height = useThree((s) => s.size.height * s.viewport.dpr);

  useEffect(
    () => () => {
      for (const p of Object.values(parts)) p.dispose();
    },
    [parts],
  );

  useFrame(() => {
    const { time: t, intro, pulse } = sceneRef.current;
    const float = floatRef.current;
    const spin = spinRef.current;
    if (!float || !spin) return;
    float.position.y = CUBE.center[1] + hover(t);
    const [rx, ry, rz] = CUBE.pose;
    spin.rotation.set(rx + Math.sin(t * 0.21) * 0.1, ry + t * 0.085, rz + Math.sin(t * 0.17) * 0.035);
    spin.scale.setScalar(0.85 + 0.15 * intro.glass);

    // the glass forms during the entrance: reflections, refraction and tint come up together
    const glass = glassRef.current?.material;
    if (glass) {
      glass.envMapIntensity = intro.glass * (1.15 + pulse.flash * 0.6);
      glass.thickness = intro.glass * 0.55;
      glass.color.copy(CLEAR).lerp(GLASS_TINT, intro.glass);
    }
    const glassLight = glassLightRef.current?.material.uniforms;
    if (glassLight) {
      glassLight.uTime.value = t;
      glassLight.uIntensity.value = intro.glass;
      glassLight.uPulse.value = pulse.flash;
    }
    const edges = edgesRef.current?.material.uniforms;
    if (edges) {
      edges.uTime.value = t;
      edges.uIntensity.value = intro.edges * 0.8 * (0.9 + 0.1 * Math.sin(t * 1.6)) * (1 + pulse.flash * 0.9);
      edges.uReveal.value = intro.edges;
    }
    const flares = flaresRef.current?.material.uniforms;
    if (flares) {
      flares.uTime.value = t;
      flares.uViewport.value = height;
      flares.uIntensity.value = intro.edges * 0.75 * (1 + pulse.flash * 1.5);
    }
  });

  return (
    <group ref={floatRef} position={CUBE.center}>
      <group ref={spinRef}>
        <mesh ref={glassRef} geometry={parts.glassGeometry} material={parts.glass} />
        <mesh ref={glassLightRef} geometry={parts.glassGeometry} material={parts.glassLight} renderOrder={4} />
        <mesh ref={edgesRef} geometry={parts.edges} material={parts.neon} renderOrder={5} />
        <points ref={flaresRef} geometry={parts.flareGeometry} material={parts.flares} renderOrder={6} frustumCulled={false} />
      </group>
    </group>
  );
}
