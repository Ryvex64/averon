'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LAPTOP, PLATFORM } from '@/lib/about-scene/config';
import { roundedRect, roundedSlab } from '@/lib/about-scene/geometry';
import { drawGrille, drawScreen } from '@/lib/about-scene/laptop-art';
import { layerMaterial } from '@/lib/about-scene/materials';
import { WORLD_VERTEX } from '@/lib/about-scene/shaders/common';
import { SHADOW_FRAGMENT } from '@/lib/about-scene/shaders/sprites';
import { useSceneRef, type ShaderMesh } from '../state';

/** A 14-inch laptop's proportions, in scene units before `LAPTOP.scale`. */
const W = 3.1; // width
const D = 2.15; // depth of the base
const T = 0.1; // base thickness
const LID_H = 2.02; // lid height
const LID_T = 0.05; // lid thickness
const CORNER = 0.16;

/** The display: 16:10, with slim side and top bezels and a slightly deeper chin. */
const SCREEN_W = W - 0.2;
const SCREEN_H = SCREEN_W / 1.6;
const SCREEN_Y = LID_H - 0.09 - SCREEN_H / 2;

/**
 * Keyboard rows, in key units; every row is 15 wide. The first is the shorter function row; the
 * last has the space bar and arrow keys.
 */
const ROWS: readonly (readonly number[])[] = [
  [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
  [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
  [1.8, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.2],
  [2.3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.7],
  [1, 1, 1, 1.25, 5.5, 1.25, 1, 1, 1, 1],
];
const KEY = 0.172; // key pitch
const KEY_GAP = 0.03;
const CAP_H = 0.022;
const KEYS_BACK = -D / 2 + 0.2; // the keyboard's back edge

interface Key {
  x: number;
  z: number;
  w: number;
  d: number;
}

function keyLayout(): { keys: Key[]; depth: number } {
  const keys: Key[] = [];
  let z = KEYS_BACK;
  ROWS.forEach((row, r) => {
    const rowDepth = (r === 0 ? 0.6 : 1) * KEY;
    let x = -7.5 * KEY;
    for (const units of row) {
      const w = units * KEY;
      keys.push({ x: x + w / 2, z: z + rowDepth / 2, w: w - KEY_GAP, d: rowDepth - KEY_GAP });
      x += w;
    }
    z += rowDepth;
  });
  return { keys, depth: z - KEYS_BACK };
}

/** A flat rounded rectangle lying face up. */
function plate(width: number, depth: number, radius: number) {
  return new THREE.ShapeGeometry(roundedRect(width, depth, radius), 8).rotateX(-Math.PI / 2);
}

function build() {
  const font = getComputedStyle(document.body).fontFamily;
  const screenMap = new THREE.CanvasTexture(drawScreen(font));
  screenMap.colorSpace = THREE.SRGBColorSpace;
  screenMap.anisotropy = 8;
  const grilleMap = new THREE.CanvasTexture(drawGrille());

  const materials = {
    // dark anodised aluminium; the clear coat catches the scene's cyan and violet
    aluminium: new THREE.MeshPhysicalMaterial({
      color: '#2d3346',
      metalness: 1,
      roughness: 0.32,
      clearcoat: 0.35,
      clearcoatRoughness: 0.28,
      envMapIntensity: 1.3,
    }),
    keycap: new THREE.MeshStandardMaterial({ color: '#0c0f19', metalness: 0.25, roughness: 0.55, envMapIntensity: 0.7 }),
    // backlight, glowing in the gaps between the keys
    well: new THREE.MeshStandardMaterial({ color: '#04050b', emissive: '#3d63ff', emissiveIntensity: 0.55, roughness: 0.9 }),
    legend: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.85, 1.35), transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false }),
    trackpad: new THREE.MeshPhysicalMaterial({ color: '#1a1f30', metalness: 0.5, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }),
    chamfer: new THREE.MeshStandardMaterial({ color: '#a2abcc', metalness: 1, roughness: 0.16 }),
    grille: new THREE.MeshBasicMaterial({ color: '#03040a', alphaMap: grilleMap, transparent: true, depthWrite: false }),
    hinge: new THREE.MeshStandardMaterial({ color: '#151926', metalness: 0.9, roughness: 0.38 }),
    bezel: new THREE.MeshPhysicalMaterial({ color: '#030409', metalness: 0, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 }),
    // the panel glows with its picture, under an anti-glare front that keeps reflections faint
    display: new THREE.MeshPhysicalMaterial({
      color: '#000000',
      emissive: '#ffffff',
      emissiveMap: screenMap,
      emissiveIntensity: 1.05,
      roughness: 0.3,
      specularIntensity: 0.25,
      envMapIntensity: 0.6,
      clearcoat: 0.15,
      clearcoatRoughness: 0.12,
      toneMapped: false,
    }),
    lens: new THREE.MeshBasicMaterial({ color: '#0d1530' }),
    port: new THREE.MeshBasicMaterial({ color: '#020206' }),
    shadow: layerMaterial({ vertexShader: WORLD_VERTEX, fragmentShader: SHADOW_FRAGMENT, uniforms: { uOpacity: { value: 0 } } }),
  };

  // keycaps and their backlit legends: one instanced draw each
  const { keys, depth: keysDepth } = keyLayout();
  const capGeometry = new RoundedBoxGeometry(1, 1, 1, 2, 0.22);
  const caps = new THREE.InstancedMesh(capGeometry, materials.keycap, keys.length);
  const legendGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const legends = new THREE.InstancedMesh(legendGeometry, materials.legend, keys.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  keys.forEach((k, i) => {
    caps.setMatrixAt(i, m.compose(p.set(k.x, T + CAP_H / 2 + 0.003, k.z), q, s.set(k.w, CAP_H, k.d)));
    // a small glyph near the top left of wide keys, centred on the rest
    const wide = k.w > KEY * 1.4;
    const gx = wide ? k.x - k.w / 2 + 0.05 : k.x;
    legends.setMatrixAt(i, m.compose(p.set(gx, T + CAP_H + 0.0045, k.z - k.d * 0.12), q, s.set(Math.min(0.045, k.w * 0.4), 1, Math.min(0.016, k.d * 0.2))));
  });

  const trackpadZ = KEYS_BACK + keysDepth + (D / 2 - 0.12 - (KEYS_BACK + keysDepth)) / 2;
  const geometries = {
    base: roundedSlab(W, D, T, CORNER, 0.026, 12).rotateX(-Math.PI / 2).translate(0, T / 2, 0),
    well: plate(15 * KEY + 0.05, keysDepth + 0.05, 0.03),
    trackpad: plate(1.3, 0.74, 0.07),
    chamfer: plate(1.326, 0.766, 0.08),
    grille: new THREE.PlaneGeometry(0.15, keysDepth).rotateX(-Math.PI / 2),
    hinge: new THREE.CylinderGeometry(0.046, 0.046, W * 0.84, 24).rotateZ(Math.PI / 2),
    lid: roundedSlab(W, LID_H, LID_T, CORNER, 0.012, 12),
    bezel: new THREE.ShapeGeometry(roundedRect(W - 0.04, LID_H - 0.04, CORNER - 0.02), 10),
    display: new THREE.PlaneGeometry(SCREEN_W, SCREEN_H),
    lens: new THREE.CircleGeometry(0.014, 20),
    port: new THREE.ShapeGeometry(roundedRect(0.09, 0.03, 0.014), 6).rotateY(-Math.PI / 2),
    shadow: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  };
  // the laptop's light falls on its keyboard
  const screenLight = new THREE.PointLight('#8fb6ff', 1.6, 2.2, 2);

  return { materials, geometries, caps, legends, capGeometry, legendGeometry, screenMap, grilleMap, screenLight, trackpadZ, keysDepth };
}

/**
 * A slim, premium laptop in the foreground below the cube: a dark aluminium unibody with softly
 * rounded edges, individual backlit keys, a glass trackpad, speaker grilles, a hinge, and a lid
 * with a glossy black bezel around a lit display. Its metal and glass reflect the scene's neon
 * (from the environment map), and it floats and turns very gently above its own soft shadow.
 */
export default function Laptop() {
  const sceneRef = useSceneRef();
  const groupRef = useRef<THREE.Group>(null);
  const shadowRef = useRef<ShaderMesh>(null);
  const parts = useMemo(() => build(), []);
  const { materials: mat, geometries: geo } = parts;

  useEffect(
    () => () => {
      for (const m of Object.values(parts.materials)) m.dispose();
      for (const g of Object.values(parts.geometries)) g.dispose();
      parts.capGeometry.dispose();
      parts.legendGeometry.dispose();
      parts.caps.dispose();
      parts.legends.dispose();
      parts.screenMap.dispose();
      parts.grilleMap.dispose();
      parts.screenLight.dispose();
    },
    [parts],
  );

  useFrame(() => {
    const g = groupRef.current;
    if (!g) return;
    const { time: t, intro } = sceneRef.current;
    const rise = 1 - Math.pow(1 - intro.laptop, 3);
    const [x, y, z] = LAPTOP.position;
    g.position.set(x, y - (1 - rise) * 0.8 + Math.sin(t * 0.7) * 0.03, z);
    g.rotation.set(Math.sin(t * 0.45) * 0.01, LAPTOP.yaw + Math.sin(t * 0.21) * 0.035, Math.sin(t * 0.33) * 0.008);
    g.scale.setScalar(LAPTOP.scale * Math.max(rise, 0.0001));
    const shadow = shadowRef.current;
    if (shadow) shadow.material.uniforms.uOpacity.value = rise * 0.5;
  });

  const lidZ = -D / 2 + 0.045;
  return (
    <>
      <group ref={groupRef}>
        {/* the base: chassis, keyboard, trackpad and grilles */}
        <mesh geometry={geo.base} material={mat.aluminium} />
        <mesh geometry={geo.well} material={mat.well} position={[0, T + 0.0015, KEYS_BACK + parts.keysDepth / 2]} />
        <primitive object={parts.caps} />
        <primitive object={parts.legends} />
        <mesh geometry={geo.chamfer} material={mat.chamfer} position={[0, T + 0.0008, parts.trackpadZ]} />
        <mesh geometry={geo.trackpad} material={mat.trackpad} position={[0, T + 0.0016, parts.trackpadZ]} />
        {[-1, 1].map((side) => (
          <mesh
            key={side}
            geometry={geo.grille}
            material={mat.grille}
            position={[side * (7.5 * KEY + 0.13), T + 0.001, KEYS_BACK + parts.keysDepth / 2]}
          />
        ))}
        {[-0.62, -0.42].map((pz) => (
          <mesh key={pz} geometry={geo.port} material={mat.port} position={[-W / 2 - 0.001, T / 2, pz]} />
        ))}
        <mesh geometry={geo.hinge} material={mat.hinge} position={[0, T + 0.012, lidZ]} />
        {/* the lid, hinged along the back edge and leaning back a little */}
        <group position={[0, T + 0.012, lidZ]} rotation={[-LAPTOP.lidTilt, 0, 0]}>
          <mesh geometry={geo.lid} material={mat.aluminium} position={[0, LID_H / 2, 0]} />
          <mesh geometry={geo.bezel} material={mat.bezel} position={[0, LID_H / 2, LID_T / 2 + 0.0012]} />
          <mesh geometry={geo.display} material={mat.display} position={[0, SCREEN_Y, LID_T / 2 + 0.0024]} />
          <mesh geometry={geo.lens} material={mat.lens} position={[0, LID_H - 0.045, LID_T / 2 + 0.0022]} />
          <primitive object={parts.screenLight} position={[0, SCREEN_Y, 0.7]} />
        </group>
      </group>
      {/* a soft shadow on the platform below, under the floating laptop */}
      <mesh
        ref={shadowRef}
        geometry={geo.shadow}
        material={mat.shadow}
        position={[LAPTOP.position[0], PLATFORM.y + 0.015, LAPTOP.position[2] - 0.1]}
        rotation={[0, LAPTOP.yaw, 0]}
        scale={[W * LAPTOP.scale * 1.45, 1, D * LAPTOP.scale * 1.6]}
        renderOrder={2}
      />
    </>
  );
}
