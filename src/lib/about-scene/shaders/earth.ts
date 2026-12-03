import { COMMON_GLSL } from './common';

/**
 * The Earth in the cube: the hero's NASA maps (Blue Marble colour; a data map with water in red
 * and city lights in green), graded into the scene's cool palette. Lit from the upper left, with
 * city lights on the night side, a sea glint, and a blue-violet haze thickening towards the rim.
 */
export const EARTH_FRAGMENT = /* glsl */ `
${COMMON_GLSL}
uniform sampler2D uColor;
uniform sampler2D uData;  // r = water, g = city lights
uniform float uMaps;      // 0 until the maps are in, then 1
uniform vec3 uSun;        // direction to the key light, world space
uniform float uPulse;
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec2 vUv;

void main(){
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 day = texture2D(uColor, vUv).rgb;
  vec4 data = texture2D(uData, vUv);
  float water = mix(1.0, data.r, uMaps);
  float lights = data.g * uMaps;

  // grade the satellite colours into the scene's palette: icy cyan land, deep blue seas, and a
  // violet cast towards the magenta side of the scene
  float lum = dot(day, vec3(0.299, 0.587, 0.114));
  vec3 land = mix(day, lum * vec3(0.6, 0.95, 1.55) + vec3(0.02, 0.04, 0.1), 0.85);
  vec3 sea = vec3(0.02, 0.07, 0.3) + day * vec3(0.1, 0.18, 0.3);
  vec3 base = mix(land, sea, water);
  base = mix(vec3(0.03, 0.1, 0.32), base, uMaps);
  base *= mix(vec3(0.9, 1.0, 1.08), vec3(1.05, 0.72, 1.2), smoothstep(-0.4, 0.9, N.x - N.y * 0.4));

  float ndl = dot(N, uSun);
  float lit = smoothstep(-0.4, 0.6, ndl);
  vec3 dayside = base * (0.4 + 1.15 * max(ndl, 0.0));
  vec3 nightside = base * 0.42 + vec3(0.04, 0.03, 0.15);
  vec3 col = mix(nightside, dayside, lit);

  // city lights: brightest on the night side, still sparkling by day
  col += vec3(1.0, 0.88, 0.66) * lights * (2.6 * (1.0 - lit) + 0.6);

  // sun glint on the oceans
  vec3 H = normalize(uSun + V);
  col += vec3(0.55, 0.78, 1.0) * pow(max(dot(N, H), 0.0), 60.0) * water * 0.5;

  // haze, cyan on the lit side and violet away from it, thickening to the rim
  float ndv = max(dot(N, V), 0.0);
  vec3 air = mix(CYAN, VIOLET, smoothstep(-0.6, 0.7, N.x * 0.75 - N.y * 0.55));
  col = mix(col, air * 0.95, pow(1.0 - ndv, 2.6) * 0.85);
  col += air * pow(1.0 - ndv, 7.0) * 0.5;

  col *= 1.0 + uPulse * 0.25;
  gl_FragColor = vec4(col, 1.0);
}`;

/** A larger back-facing shell around the Earth: the glow of its atmosphere against space. */
export const ATMOSPHERE_VERTEX = /* glsl */ `
varying vec3 vNormalV;
varying vec3 vNormalW;
void main(){
  vNormalV = normalize(normalMatrix * normal);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export const ATMOSPHERE_FRAGMENT = /* glsl */ `
${COMMON_GLSL}
uniform float uIntensity;
uniform float uLimb; // how far in from the shell's outline the planet's edge falls (-normal.z there)
varying vec3 vNormalV;
varying vec3 vNormalW;
void main(){
  float s = clamp(-vNormalV.z, 0.0, 1.0); // far side of the shell: 0 at its outline, rising inwards
  float i = pow(smoothstep(0.0, uLimb, s), 2.2);
  vec3 c = mix(CYAN, VIOLET, smoothstep(-0.6, 0.7, vNormalW.x * 0.75 - vNormalW.y * 0.55));
  gl_FragColor = light(c * i * uIntensity);
}`;
