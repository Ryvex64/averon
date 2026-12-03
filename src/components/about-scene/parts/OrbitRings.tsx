'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { SceneQuality } from '@/lib/about-scene/capability';
import { CUBE, hover, RINGS, type RingSpec } from '@/lib/about-scene/config';
import { ringGeometry } from '@/lib/about-scene/geometry';
import { lightMaterial } from '@/lib/about-scene/materials';
import { NEON_FRAGMENT, NEON_VERTEX } from '@/lib/about-scene/shaders/neon';
import { SPRITE_FRAGMENT, SPRITE_VERTEX } from '@/lib/about-scene/shaders/sprites';
import { useSceneRef, type ShaderMesh, type ShaderPoints } from '../state';

const FOCUS = new THREE.Vector3(...CUBE.center);

function buildRing(spec: RingSpec, index: number, quality: SceneQuality) {
  const tube = ringGeometry(spec.radius, spec.tube, quality === 'high' ? 360 : 220);
  const neon = lightMaterial({
    vertexShader: NEON_VERTEX,
    fragmentShader: NEON_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uCore: { value: 0.11 },
      uGlow: { value: 0.5 },
      uHalo: { value: 0.26 },
      uHue: { value: spec.hue },
      uSpread: { value: 1 },
      uFlow: { value: 0.5 },
      uFlowSpeed: { value: 0.9 + index * 0.2 },
      uFlowScale: { value: Math.PI * 6 },
      uComets: { value: spec.comets },
      uCometSpeed: { value: spec.cometSpeed },
      uReveal: { value: 0 },
      uFocus: { value: FOCUS },
      uBackDim: { value: 0.36 },
    },
  });

  // sparks riding the ring: their positions are worked out in the vertex shader
  const count = quality === 'high' ? spec.sparks : Math.ceil(spec.sparks / 2);
  const sparkGeometry = new THREE.BufferGeometry();
  sparkGeometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3));
  sparkGeometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(Array.from({ length: count }, (_, i) => (i + 0.37 * index) / count), 1));
  sparkGeometry.setAttribute('aSize', new THREE.Float32BufferAttribute(Array.from({ length: count }, (_, i) => 0.16 + ((i * 7) % 5) * 0.03), 1));
  const colors = Array.from({ length: count }, (_, i) => (i % 2 ? [0.95, 0.75, 1.0] : [0.75, 0.95, 1.0])).flat();
  sparkGeometry.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
  const sparks = lightMaterial({
    vertexShader: SPRITE_VERTEX,
    fragmentShader: SPRITE_FRAGMENT,
    defines: { RING: '' },
    uniforms: {
      uTime: { value: 0 },
      uViewport: { value: 1 },
      uIntensity: { value: 0 },
      uRadius: { value: spec.radius },
      // relative to the ring, which turns too
      uSpeed: { value: Math.sign(spec.spin) * (0.1 + index * 0.03) },
    },
  });
  return { tube, neon, sparkGeometry, sparks, count };
}

/**
 * Elliptical orbits around the cube: neon rings tilted towards the viewer, each swaying and
 * turning at its own speed, with comets and sparks travelling along them. Parts behind the cube
 * are dimmer, and the Earth hides whatever passes behind it.
 */
export default function OrbitRings({ quality }: { quality: SceneQuality }) {
  const sceneRef = useSceneRef();
  const height = useThree((s) => s.size.height * s.viewport.dpr);
  const rings = useMemo(() => RINGS.map((spec, i) => buildRing(spec, i, quality)), [quality]);
  const centreRef = useRef<THREE.Group>(null);
  const tiltsRef = useRef<(THREE.Group | null)[]>([]);
  const spinnersRef = useRef<(THREE.Group | null)[]>([]);
  const tubesRef = useRef<(ShaderMesh | null)[]>([]);
  const sparksRef = useRef<(ShaderPoints | null)[]>([]);

  useEffect(
    () => () => {
      for (const r of rings) {
        r.tube.dispose();
        r.neon.dispose();
        r.sparkGeometry.dispose();
        r.sparks.dispose();
      }
    },
    [rings],
  );

  useFrame(() => {
    const { time: t, intro, pulse } = sceneRef.current;
    // centred on the cube as it hovers
    if (centreRef.current) centreRef.current.position.y = CUBE.center[1] + hover(t);
    RINGS.forEach((spec, i) => {
      // the plane sways (always open towards the viewer); the ring turns within it
      const tilt = tiltsRef.current[i];
      if (tilt) {
        const w = t * spec.swaySpeed + i * 1.9;
        tilt.rotation.set(spec.tilt[0] + Math.sin(w) * spec.sway, 0, spec.tilt[1] + Math.sin(w * 0.77 + 1.3) * spec.sway * 1.4);
      }
      const spinner = spinnersRef.current[i];
      if (spinner) spinner.rotation.y = t * spec.spin + i * 2.1;
      const shown = intro.rings[i].v;
      const tube = tubesRef.current[i]?.material.uniforms;
      if (tube) {
        tube.uTime.value = t;
        tube.uReveal.value = shown;
        tube.uIntensity.value = spec.brightness * Math.min(1, shown * 1.4) * (1 + pulse.flash * 0.5);
      }
      const sparks = sparksRef.current[i]?.material.uniforms;
      if (sparks) {
        sparks.uTime.value = t;
        sparks.uViewport.value = height;
        sparks.uIntensity.value = shown * shown;
      }
    });
  });

  return (
    <group ref={centreRef} position={CUBE.center}>
      {rings.map((r, i) => {
        const spec = RINGS[i];
        return (
          <group
            key={i}
            rotation={[spec.tilt[0], 0, spec.tilt[1]]}
            ref={(el) => {
              tiltsRef.current[i] = el;
            }}
          >
            <group
              ref={(el) => {
                spinnersRef.current[i] = el;
              }}
            >
              <mesh
                ref={(el) => {
                  tubesRef.current[i] = el as ShaderMesh | null;
                }}
                geometry={r.tube}
                material={r.neon}
                renderOrder={5}
                frustumCulled={false}
              />
              {r.count > 0 && (
                <points
                  ref={(el) => {
                    sparksRef.current[i] = el as ShaderPoints | null;
                  }}
                  geometry={r.sparkGeometry}
                  material={r.sparks}
                  renderOrder={6}
                  frustumCulled={false}
                />
              )}
            </group>
          </group>
        );
      })}
    </group>
  );
}
