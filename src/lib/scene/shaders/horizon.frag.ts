import { EQUIRECT_GLSL } from '../../gl/glsl/equirect';
import { NOISE_GLSL } from '../../gl/glsl/noise';

/**
 * Fragment shader for the planet horizon behind the contact panel and footer.
 *
 * The Earth seen from its night side with the sun behind it: the surface is dark, with real city
 * lights and drifting weather, and only the atmosphere along the limb catches the light. Output is
 * premultiplied: opaque on the planet (it hides the stars behind it), glow elsewhere.
 */
export const HORIZON_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec2 res;          // canvas size in CSS pixels
uniform float scale;       // device pixels per CSS pixel
uniform vec3 planet;       // centre x, centre y (CSS pixels from the top-left) and radius
uniform sampler2D earthData;  // r = water, g = city lights
uniform float earthMix;    // 0 until the map has loaded, then 1

${NOISE_GLSL}

${EQUIRECT_GLSL}

// Tipped so the northern hemisphere's cities face us, centred over the North Atlantic:
// the Americas towards the left, Europe and Africa towards the right
const float TILT = 0.38;
const float SPIN = -0.42;

vec3 nightSide(vec2 q){
  vec3 n = vec3(q.x, -q.y, sqrt(max(1.0 - dot(q, q), 0.0)));
  vec3 p = vec3(n.x, cos(TILT) * n.y - sin(TILT) * n.z, sin(TILT) * n.y + cos(TILT) * n.z);
  p = vec3(cos(SPIN) * p.x + sin(SPIN) * p.z, p.y, -sin(SPIN) * p.x + cos(SPIN) * p.z);
  vec2 uv = vec2(atan(p.x, p.z) / 6.2831853 + 0.5, 0.5 - asin(clamp(p.y, -1.0, 1.0)) / 3.1415927);
  vec3 data = equirect(earthData, uv).rgb;
  float water = mix(1.0, smoothstep(0.35, 0.65, data.r), earthMix);

  // weather, as on the hero's Earth
  vec3 w = vec3(p.x * 2.2, p.y * 5.0, p.z * 2.2);
  float cloud = fbm3(w * 1.9 + fbm3(w * 0.9 + 5.0) * 2.2);
  cloud = smoothstep(0.54, 0.8, cloud) * (0.7 + 0.3 * noise3(w * 9.0));

  // night: land a shade lighter than the sea, both close to black
  vec3 col = mix(vec3(0.020, 0.028, 0.075), vec3(0.008, 0.014, 0.055), water);
  // cities: the map is magnified a lot here, so a lit area would read as a flat patch. Real towns
  // at night are clusters of small lights, so break the map into a fine grain of points.
  float lights = smoothstep(0.12, 0.6, data.g) * (1.0 - water) * earthMix;
  lights *= smoothstep(0.58, 0.86, noise3(p * 900.0)) * 1.6 + smoothstep(0.3, 0.8, data.g) * 0.08;
  col += vec3(1.0, 0.76, 0.46) * lights * (1.0 - cloud * 0.85) * 0.55;
  col = mix(col, vec3(0.035, 0.045, 0.12), cloud * 0.45);

  // sunlight wrapping round from behind: a thin crescent along the limb, strongest at the top
  float f = 1.0 - n.z;
  float top = 0.5 + 0.5 * smoothstep(0.2, -0.8, q.y);
  vec3 rim = mix(vec3(0.10, 0.60, 1.0), vec3(0.95, 0.38, 1.0), smoothstep(-0.55, 0.55, q.x));
  col += rim * (pow(f, 7.0) * 0.85 + pow(f, 2.6) * 0.05) * top;
  return col;
}

void main(){
  vec2 px = vec2(gl_FragCoord.x / scale, res.y - gl_FragCoord.y / scale);
  vec2 q = (px - planet.xy) / planet.z;
  float r = length(q);
  vec2 u = q / max(r, 1.0);
  float edge = (r - 1.0) * planet.z;   // pixels outside the limb
  float disc = smoothstep(0.8, -0.8, edge);

  vec3 col = vec3(0.0);
  if (disc > 0.0) col = nightSide(u) * disc;

  // the atmosphere along the limb: a white-hot line, a bright band and a wide haze,
  // cyan on the left turning pink-magenta on the right, brightest at the top
  vec3 air = mix(vec3(0.16, 0.72, 1.0), vec3(1.0, 0.50, 0.98), smoothstep(-0.55, 0.55, u.x));
  float top = 0.45 + 0.55 * smoothstep(0.3, -0.85, u.y);
  float o = max(edge, 0.0), in_ = max(-edge, 0.0);
  col += vec3(0.80, 0.93, 1.0) * exp(-abs(edge) / 1.8) * 0.95 * top;
  col += air * (exp(-o / 9.0) * (1.0 - disc) * 0.85 + exp(-in_ / 7.0) * disc * 0.6) * top;
  col += air * exp(-o / 26.0) * (1.0 - disc) * 0.28 * top;
  col += mix(air, vec3(0.20, 0.16, 0.85), 0.5) * exp(-o / 80.0) * (1.0 - disc) * 0.10;

  // the hero's filmic roll-off, then premultiplied output
  col = 1.0 - exp(-col * 1.5);
  float a = max(disc, max(col.r, max(col.g, col.b)));
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0 * a;
  gl_FragColor = vec4(clamp(col, 0.0, a), a);
}
`;
