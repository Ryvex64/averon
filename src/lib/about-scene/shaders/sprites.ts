import { NOISE_GLSL } from '@/lib/gl/glsl/noise';
import { COMMON_GLSL } from './common';

/**
 * Point sprites: corner flares, sparks riding the orbit rings, drifting dust and distant stars.
 * Sizes are in world units, so sprites shrink with distance like everything else. Positions that
 * move (`RING`, `DUST`) are worked out here, on the GPU, so nothing is uploaded per frame.
 */
export const SPRITE_VERTEX = /* glsl */ `
attribute float aSize;
attribute float aSeed;
attribute vec3 aColor;
uniform float uTime;
uniform float uViewport;   // drawing-buffer height in pixels
uniform float uIntensity;
#ifdef RING
uniform float uRadius;
uniform float uSpeed;
#endif
#ifdef DUST
uniform float uRise;
uniform float uHeight;
#endif
varying vec3 vColor;
void main(){
  vec3 p = position;
#ifdef RING
  float a = aSeed * 6.2831853 + uTime * uSpeed * (0.75 + 0.5 * fract(aSeed * 13.7));
  p = vec3(cos(a) * uRadius, 0.0, sin(a) * uRadius);
#endif
#ifdef DUST
  p.y = mod(p.y + uTime * uRise * (0.4 + fract(aSeed * 7.1)) + uHeight * 0.5, uHeight) - uHeight * 0.5;
  p.x += sin(uTime * 0.27 + aSeed * 40.0) * 0.12;
  p.z += cos(uTime * 0.21 + aSeed * 23.0) * 0.12;
#endif
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float twinkle = 0.55 + 0.45 * sin(uTime * (0.8 + 2.4 * fract(aSeed * 3.3)) + aSeed * 50.0);
#ifdef DUST
  // fade in and out at the top and bottom of the column
  twinkle *= 1.0 - smoothstep(0.3, 0.5, abs(p.y / uHeight));
#endif
  gl_PointSize = max(aSize * projectionMatrix[1][1] * uViewport * 0.5 / -mv.z, 1.0);
  vColor = aColor * twinkle * uIntensity;
}`;

export const SPRITE_FRAGMENT = /* glsl */ `
${COMMON_GLSL}
varying vec3 vColor;
void main(){
  vec2 q = gl_PointCoord - 0.5;
  float r = length(q) * 2.0;
  float i = exp(-r * r * 16.0) + exp(-r * 5.0) * 0.3;
#ifdef FLARE
  // four-point star, like the glints on the hero's cube
  i = exp(-r * r * 40.0) * 1.4 + exp(-r * 7.0) * 0.35;
  i += (exp(-abs(q.y) * 90.0 - abs(q.x) * 6.0) + exp(-abs(q.x) * 90.0 - abs(q.y) * 6.0)) * 0.9;
#endif
  i *= 1.0 - smoothstep(0.38, 0.5, max(abs(q.x), abs(q.y)));
  gl_FragColor = light(vColor * i);
}`;

/** A soft round glow facing the camera (with BILLBOARD_VERTEX). */
export const HALO_FRAGMENT = /* glsl */ `
${COMMON_GLSL}
uniform float uIntensity;
uniform vec3 uInner;
uniform vec3 uOuter;
uniform float uFalloff;
varying vec2 vUv;
void main(){
  float r = length(vUv - 0.5) * 2.0;
  float i = exp(-r * r * uFalloff) * (1.0 - smoothstep(0.75, 1.0, r));
  vec3 c = mix(uOuter, uInner, exp(-r * r * uFalloff * 3.0));
  gl_FragColor = light(c * i * uIntensity);
}`;

/** A soft contact shadow (with WORLD_VERTEX on a flat quad): black, fading out from the middle. */
export const SHADOW_FRAGMENT = /* glsl */ `
uniform float uOpacity;
varying vec2 vUv;
void main(){
  float r = length((vUv - 0.5) * 2.0);
  float a = pow(1.0 - smoothstep(0.0, 1.0, r), 1.6) * uOpacity;
  gl_FragColor = vec4(0.0, 0.0, 0.0, a);
}`;

/**
 * Shafts of light fanning out from behind the cube (with BILLBOARD_VERTEX): broad soft rays that
 * turn and breathe slowly, fading with distance. Whole-number frequencies keep the pattern
 * seamless all the way round.
 */
export const RAYS_FRAGMENT = /* glsl */ `
${COMMON_GLSL}
${NOISE_GLSL}
uniform float uTime;
uniform float uIntensity;
varying vec2 vUv;
void main(){
  vec2 p = vUv - 0.5;
  float r = length(p) * 2.0;
  float a = atan(p.y, p.x);
  float s = (0.5 + 0.5 * sin(a * 5.0 + uTime * 0.07)) * (0.5 + 0.5 * sin(a * 3.0 - uTime * 0.05 + 1.3));
  s += 0.35 * pow(0.5 + 0.5 * sin(a * 11.0 + uTime * 0.11 + 0.6), 6.0);
  float shafts = pow(s, 2.5) * (0.75 + 0.25 * noise2(vec2(r * 4.0 - uTime * 0.3, a)));
  float fall = exp(-r * 2.4) * smoothstep(0.08, 0.3, r) * (1.0 - smoothstep(0.7, 1.0, r));
  vec3 c = mix(CYAN, VIOLET, smoothstep(-0.4, 0.4, p.x - p.y * 0.6));
  gl_FragColor = light(c * shafts * fall * uIntensity);
}`;
