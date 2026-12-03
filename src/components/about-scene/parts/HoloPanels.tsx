'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { SceneQuality } from '@/lib/about-scene/capability';
import { BEHIND_GLASS_Z, CUBE, EARTH, PANELS } from '@/lib/about-scene/config';
import { roundedSlab } from '@/lib/about-scene/geometry';
import { layerMaterial, rawTexture } from '@/lib/about-scene/materials';
import { CELLS, cellUv, createAtlasCanvas, loadLandMask, PAD, paintPanelAtlas, type LandMask } from '@/lib/about-scene/panel-art';
import { PANEL_FRAGMENT, PANEL_VERTEX, SLAB_FRAGMENT, SLAB_VERTEX } from '@/lib/about-scene/shaders/panel';
import { useSceneRef, type ShaderMesh } from '../state';

/** The glass slabs' thickness, corner radius and edge bevel, world units. */
const DEPTH = 0.04;
const RADIUS = 0.06;
const BEVEL = 0.014;
/** How far the art floats in front of the glass. */
const LIFT = DEPTH / 2 + 0.012;

function build(quality: SceneQuality, anisotropy: number) {
  // final size from the start: the GPU copy can't change size once it's been allocated
  const canvas = createAtlasCanvas(quality === 'high' ? 1 : 0.5);
  const texture = rawTexture(new THREE.CanvasTexture(canvas));
  texture.premultiplyAlpha = true;
  texture.anisotropy = Math.min(4, anisotropy);
  const panels = PANELS.map((spec) => {
    const cell = CELLS[spec.kind];
    const artW = cell.w - PAD * 2;
    const artH = cell.h - PAD * 2;
    const height = spec.height;
    const width = (height * artW) / artH;
    // behind the cube: drawn before the glass, so it refracts them, and a little dimmer with distance
    const behind = spec.position[2] < BEHIND_GLASS_Z;
    const common = { uTime: { value: 0 }, uOpacity: { value: 0 }, uSeed: { value: spec.seed }, uPulse: { value: 0 } };
    const slab = layerMaterial({
      vertexShader: SLAB_VERTEX,
      fragmentShader: SLAB_FRAGMENT,
      behindGlass: behind,
      uniforms: { ...structuredClone(common), uSize: { value: new THREE.Vector2(width, height) }, uRadius: { value: RADIUS } },
    });
    const art = layerMaterial({
      vertexShader: PANEL_VERTEX,
      fragmentShader: PANEL_FRAGMENT,
      behindGlass: behind,
      uniforms: { ...structuredClone(common), uAtlas: { value: texture }, uRect: { value: new THREE.Vector4(...cellUv(spec.kind)) } },
    });
    return {
      behind,
      fade: behind ? 0.8 : 1,
      slabGeometry: roundedSlab(width, height, DEPTH, RADIUS, BEVEL),
      slab,
      // the art's cell includes its padding: scale it so the drawn panel lines up with the glass
      artGeometry: new THREE.PlaneGeometry((width * cell.w) / artW, (height * cell.h) / artH),
      art,
    };
  });
  return { canvas, texture, panels };
}

const from = new THREE.Vector3(...CUBE.center);
const to = new THREE.Vector3();

/**
 * Holographic screens floating round the cube: slabs of tinted glass with lit, bevelled edges,
 * the dashboards floating just in front of them. Each drifts and turns gently on its own, so the
 * glass catches the light; they fly out of the cube during the entrance.
 */
export default function HoloPanels({ quality }: { quality: SceneQuality }) {
  const sceneRef = useSceneRef();
  const invalidate = useThree((s) => s.invalidate);
  const anisotropy = useThree((s) => s.gl.capabilities.getMaxAnisotropy());
  const { canvas, texture, panels } = useMemo(() => build(quality, anisotropy), [quality, anisotropy]);
  const groupsRef = useRef<(THREE.Group | null)[]>([]);
  const slabsRef = useRef<(ShaderMesh | null)[]>([]);
  const artsRef = useRef<(ShaderMesh | null)[]>([]);

  useEffect(() => {
    let cancelled = false;
    const font = getComputedStyle(document.body).fontFamily;
    const paint = (land: LandMask | null) => {
      if (cancelled) return;
      paintPanelAtlas(canvas, font, land);
      texture.needsUpdate = true;
      invalidate();
    };
    // draw once the page font is in, then again with the real continents on the map
    document.fonts.ready.then(() => paint(null));
    loadLandMask(EARTH.maps.data).then((land) => {
      if (land) document.fonts.ready.then(() => paint(land));
    });
    return () => {
      cancelled = true;
    };
  }, [canvas, texture, invalidate]);

  useEffect(
    () => () => {
      texture.dispose();
      for (const p of panels) {
        p.slabGeometry.dispose();
        p.slab.dispose();
        p.artGeometry.dispose();
        p.art.dispose();
      }
    },
    [texture, panels],
  );

  useFrame(() => {
    const { time: t, intro, pulse } = sceneRef.current;
    PANELS.forEach((spec, i) => {
      const group = groupsRef.current[i];
      if (!group) return;
      const v = intro.panels[i].v;
      const out = 1 - Math.pow(1 - v, 3);
      const phase = spec.seed * 20;
      to.set(...spec.position);
      group.position.lerpVectors(from, to, 0.45 + 0.55 * out);
      group.position.y += Math.sin(t * 0.55 + phase) * 0.07;
      group.position.x += Math.sin(t * 0.31 + phase * 1.3) * 0.03;
      // turning gently, so the glass and its edges catch the light
      group.rotation.set(
        Math.sin(t * 0.4 + phase) * 0.06,
        spec.yaw + Math.sin(t * 0.23 + phase) * 0.1,
        Math.sin(t * 0.35 + phase * 0.7) * 0.025,
      );
      group.scale.setScalar(0.8 + 0.2 * out);
      const opacity = v * panels[i].fade;
      for (const mesh of [slabsRef.current[i], artsRef.current[i]]) {
        if (!mesh) continue;
        const u = mesh.material.uniforms;
        u.uTime.value = t;
        u.uOpacity.value = opacity;
        u.uPulse.value = pulse.flash;
      }
    });
  });

  return (
    <group>
      {panels.map((p, i) => (
        <group
          key={i}
          ref={(el) => {
            groupsRef.current[i] = el;
          }}
        >
          <mesh
            ref={(el) => {
              slabsRef.current[i] = el as ShaderMesh | null;
            }}
            geometry={p.slabGeometry}
            material={p.slab}
            renderOrder={p.behind ? 1 : 3}
            frustumCulled={false}
          />
          <mesh
            ref={(el) => {
              artsRef.current[i] = el as ShaderMesh | null;
            }}
            geometry={p.artGeometry}
            material={p.art}
            position={[0, 0, LIFT]}
            renderOrder={p.behind ? 2 : 4}
            frustumCulled={false}
          />
        </group>
      ))}
    </group>
  );
}
