import { COMMON_GLSL } from './common';

/**
 * Neon tubes: the cube's edges and the orbit rings. Each is a real tube mesh, so it sits in the
 * scene's depth (hidden behind the Earth, seen through the glass); the fragment shader turns the
 * tube's cross-section into a white-hot core inside a soft coloured halo.
 *
 * `aAlong` runs 0 to 1 along the line, `aId` tells lines apart (for the flowing pulses).
 */
export const NEON_VERTEX = /* glsl */ `
attribute float aAlong;
attribute float aId;
attribute vec3 aTangent;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vTangentW;
varying float vAlong;
varying float vId;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vTangentW = mat3(modelMatrix) * aTangent;
  vAlong = aAlong;
  vId = aId;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const NEON_FRAGMENT = /* glsl */ `
${COMMON_GLSL}
uniform float uTime;
uniform float uIntensity;   // overall brightness (intro, energy pulses)
uniform float uCore;        // width of the white core, as a fraction of the tube's radius
uniform float uGlow;        // brightness of the saturated glow around the core
uniform float uHalo;        // brightness of the wide, soft outer glow
uniform float uHue;         // shifts the colour along the accent gradient
uniform float uSpread;      // stretches the colour gradient (small objects need more to span it)
uniform float uFlow;        // strength of the pulses flowing along the line
uniform float uFlowSpeed;
uniform float uFlowScale;
uniform float uComets;      // bright comets per loop (rings), 0 for none
uniform float uCometSpeed;
uniform float uReveal;      // 0 to 1: how much of the line is drawn
uniform vec3 uFocus;        // the cube's centre, world space
uniform float uBackDim;     // brightness of the parts behind the focus
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vTangentW;
varying float vAlong;
varying float vId;

void main(){
  vec3 V = normalize(cameraPosition - vWorld);
  // How far across the tube this point is, as seen from here. Measured in the plane across the
  // tube, so a stretch seen nearly end-on (where a ring curves towards the viewer) still has its
  // bright core, instead of going dark.
  vec3 across = V;
  float tl = length(vTangentW);
  if (tl > 0.5) {
    vec3 T = vTangentW / tl;
    vec3 p = V - dot(V, T) * T;
    float pl = length(p);
    if (pl > 1e-4) across = p / pl;
  }
  float ndv = clamp(abs(dot(normalize(vNormalW), across)), 0.0, 1.0);
  // three layers across the tube: a white-hot core, a saturated glow around it, a soft halo
  float d = sqrt(1.0 - ndv * ndv); // 0 on the centre line, 1 at the tube's outline
  float core = exp(-d * d / (uCore * uCore));
  float glow = exp(-d * d / (uCore * uCore * 10.0));
  float halo = pow(1.0 - d, 3.0);

  vec3 tint = accent(0.5 + (diagonal(vWorld) - 0.5) * uSpread + uHue);
  float flow = 1.0 + uFlow * pow(0.5 + 0.5 * sin(vAlong * uFlowScale - uTime * uFlowSpeed + vId * 1.7), 14.0);

  float comet = 0.0;
  if (uComets > 0.0) {
    float ph = fract(vAlong * uComets - uTime * uCometSpeed);
    comet = pow(ph, 9.0) * (1.0 - smoothstep(0.97, 1.0, ph));
  }

  // parts behind the cube read as further away (behind > 0 there)
  float behind = dot(uFocus - vWorld, normalize(cameraPosition - uFocus));
  float dim = mix(1.0, uBackDim, smoothstep(-0.3, 1.1, behind));

  float reveal = 1.0 - smoothstep(uReveal * 1.06 - 0.06, uReveal * 1.06, vAlong);

  vec3 c = HOT * core + tint * (core * 0.5 + glow * uGlow + halo * uHalo);
  c *= flow * (1.0 + comet * 3.0);
  c *= dim * uIntensity * reveal;
  gl_FragColor = light(c);
}`;
