import * as THREE from 'three';

type Uniforms = Record<string, THREE.IUniform>;

interface MaterialOptions {
  vertexShader: string;
  fragmentShader: string;
  uniforms: Uniforms;
  side?: THREE.Side;
  defines?: Record<string, string | number | boolean>;
  depthTest?: boolean;
  /**
   * For things behind or inside the glass cube. They're drawn in the opaque pass, which three's
   * transmission pass captures, so the cube refracts them. They blend "over" rather than add, which
   * keeps that capture readable (see `glass.ts`).
   */
  behindGlass?: boolean;
}

const OVER = {
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
} as const;

const ADD = {
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.OneFactor,
  blendDstAlpha: THREE.OneFactor,
} as const;

/**
 * Light added on top of what's already drawn (glows, neon, sparks). The shaders output alpha =
 * brightest channel, so the canvas stays valid premultiplied alpha. Behind the glass it blends
 * "over" instead, which looks much the same for a glow.
 */
export function lightMaterial({ side = THREE.FrontSide, depthTest = true, behindGlass = false, ...rest }: MaterialOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...rest,
    ...(behindGlass ? OVER : ADD),
    side,
    depthTest,
    depthWrite: false,
    transparent: !behindGlass,
  });
}

/** A see-through layer (glass, screens) whose shader outputs premultiplied colour. */
export function layerMaterial({ side = THREE.FrontSide, depthTest = true, behindGlass = false, ...rest }: MaterialOptions): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    ...rest,
    ...OVER,
    side,
    depthTest,
    depthWrite: false,
    transparent: !behindGlass,
  });
}

/** A data texture that's sampled exactly as stored: no colour-space conversion, as the shaders expect. */
export function rawTexture<T extends THREE.Texture>(texture: T): T {
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}
