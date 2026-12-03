import { COMMON_GLSL } from './common';

/**
 * Light carried by the glass cube's surfaces, added over the physical glass (which does the
 * refraction and reflections, see `../glass.ts`): a cyan-to-violet glow piped in from every edge and
 * fading across each face, brighter rims at grazing angles, and a slow sheen sweeping over one face
 * after another.
 */
export const GLASS_LIGHT_VERTEX = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vNormalL;
varying vec2 vUv;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vNormalL = normal;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const GLASS_LIGHT_FRAGMENT = /* glsl */ `
${COMMON_GLSL}
uniform float uTime;
uniform float uIntensity;
uniform float uPulse;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vNormalL;
varying vec2 vUv;

void main(){
  vec3 V = normalize(cameraPosition - vWorld);
  float ndv = clamp(abs(dot(normalize(vNormalW), V)), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 3.0);

  // which face this is, to stagger the sheen
  vec3 an = abs(vNormalL);
  float face = an.x > max(an.y, an.z) ? (vNormalL.x > 0.0 ? 1.0 : 2.0)
             : an.y > an.z ? (vNormalL.y > 0.0 ? 3.0 : 4.0) : (vNormalL.z > 0.0 ? 5.0 : 6.0);

  // glow piped in from the edges: strong along them, fading across the face
  vec2 f = abs(vUv - 0.5) * 2.0;
  float e = max(f.x, f.y);
  float edge = exp(-(1.0 - e) * 26.0) * 0.8 + exp(-(1.0 - e) * 6.5) * 0.2;
  vec3 tint = accent(0.5 + (diagonal(vWorld) - 0.5) * 1.5 - 0.06);

  float s = (vUv.x + vUv.y) * 0.5 - fract(uTime * 0.05 + face * 0.23) * 2.6 + 0.8;
  float sheen = exp(-s * s * 60.0) * 0.5 + exp(-pow(s - 0.1, 2.0) * 800.0) * 0.35;

  vec3 c = tint * (edge * 0.5 + fres * 0.1) + HOT * sheen * (0.07 + fres * 0.3);
  gl_FragColor = light(c * uIntensity * (1.0 + uPulse * 0.8));
}`;
