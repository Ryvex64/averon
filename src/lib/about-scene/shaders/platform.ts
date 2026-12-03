import { COMMON_GLSL } from './common';

/**
 * The faint holographic platform beneath the laptop and cube: a few thin concentric rings, one arc
 * sweeping slowly round, light pooling in the middle, and the ring that races outwards on every
 * energy pulse. Kept quiet, so it grounds the scene without competing with it. Drawn on a flat
 * disc, in its local XY plane.
 */
export const PLATFORM_VERTEX = /* glsl */ `
varying vec3 vLocal;
varying vec3 vWorld;
void main(){
  vLocal = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const PLATFORM_FRAGMENT = /* glsl */ `
${COMMON_GLSL}
uniform float uTime;
uniform float uIntensity;
uniform float uRadius;
uniform float uShock;      // 0 to 1: how far the pulse ring has travelled
uniform float uShockAlpha;
varying vec3 vLocal;
varying vec3 vWorld;

// a thin ring at radius 'at', kept at least a pixel wide
float band(float r, float at, float w){
  float aa = fwidth(r);
  float d = r - at;
  return exp(-d * d / (w * w + aa * aa));
}

void main(){
  float r = length(vLocal.xy);
  float a = atan(vLocal.y, vLocal.x) / 6.2831853 + 0.5;
  float c = 0.0;
  c += band(r, 1.15, 0.008) * 0.45;
  c += band(r, 1.95, 0.012) * 0.55 + band(r, 1.95, 0.12) * 0.07;
  c += band(r, 2.75, 0.007) * 0.3;
  // one arc sweeping slowly round
  c += smoothstep(0.75, 1.0, fract(a + uTime * 0.04)) * band(r, 1.95, 0.012) * 0.6;
  // light pooling in the middle
  c += exp(-r * 1.6) * 0.22;
  // the pulse ring
  float sr = mix(0.7, uRadius, uShock);
  c += band(r, sr, 0.035 + uShock * 0.08) * uShockAlpha * 0.8;

  float fade = 1.0 - smoothstep(uRadius * 0.45, uRadius, r);
  vec3 col = accent(diagonal(vWorld)) * c;
  gl_FragColor = light(col * fade * uIntensity);
}`;
