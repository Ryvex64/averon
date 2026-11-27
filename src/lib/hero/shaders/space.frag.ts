import { EARTH_NETWORK_GLSL } from '../earth-network';

/**
 * Fragment shader for the full-bleed space background.
 *
 * Scene positions are measured in stage widths from the stage's top-left corner (the `stage`
 * uniform), so the planet, orbit trails and beacons stay lined up with the HTML sprites at any size.
 * Draws nebulae, four star layers, the Earth (satellite maps, weather, city lights and a sparse
 * network of routes) and neon orbits.
 */
export const SPACE_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec2 res;      // canvas size in CSS pixels
uniform float scale;   // device pixels per CSS pixel
uniform vec4 stage;    // x, y, width, height of the stage in CSS pixels
uniform vec2 pointer;
uniform float time, side;

// Scene positions are in stage widths, measured from the stage's top-left corner
const vec2 CENTRE = vec2(0.37, 1.007); // planet
const float R = 0.635;

float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hash3(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float noise2(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float noise3(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm2(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }
float fbm3(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise3(p); p = p * 2.07 + 3.1; a *= 0.5; } return s; }

// A layer of twinkling stars on a pixel grid; the brightest get cross flares
vec3 stars(vec2 px, float cellSize, float density, float size, float flare){
  vec2 g = px / cellSize, id = floor(g);
  float h = hash(id + cellSize);
  if (h < 1.0 - density) return vec3(0.0);
  vec2 at = vec2(hash(id + 1.3), hash(id + 7.9)) * 0.6 + 0.2;
  vec2 d = (fract(g) - at) * cellSize;
  float tw = 0.65 + 0.35 * sin(time * (0.7 + h * 2.5) + h * 90.0);
  float i = exp(-dot(d, d) / (size * size));
  i += flare * (exp(-abs(d.y) * 1.8 - abs(d.x) * 0.22) + exp(-abs(d.x) * 1.8 - abs(d.y) * 0.22) + exp(-length(d) * 0.28) * 0.5);
  vec3 c = mix(vec3(0.55, 0.8, 1.0), vec3(0.88, 0.6, 1.0), step(0.55, hash(id + 4.2)));
  return c * i * tw;
}

// Tilted elliptical light trail with a travelling comet
vec3 orbit(vec2 s, vec2 c, vec2 ab, float angle, vec3 tint, float speed){
  vec2 q = s - c;
  q = vec2(cos(angle) * q.x + sin(angle) * q.y, -sin(angle) * q.x + cos(angle) * q.y);
  float k = length(q / ab);
  float d = abs(k - 1.0) * k / max(length(q / (ab * ab)), 0.0001);
  float ph = fract(atan(q.y / ab.y, q.x / ab.x) / 6.28318 - time * speed);
  float comet = pow(ph, 6.0) * smoothstep(1.0, 0.93, ph);
  float w = stage.z;
  float line = exp(-d * w / 0.9) * (0.7 + comet * 1.8);
  float glow = exp(-d * w / 6.0) * (0.28 + comet * 0.7) + exp(-d * w / 22.0) * 0.07;
  return tint * (line * 1.2 + glow * 1.15) + vec3(0.8, 0.9, 1.0) * line * comet;
}

// Bright knots of light
vec3 beacon(vec2 s, vec2 at, vec3 tint, float power){
  vec2 d = (s - at) * stage.z;
  float pulse = 0.85 + 0.15 * sin(time * 1.7 + at.x * 40.0);
  float core = exp(-dot(d, d) / 7.0) * 1.6;
  float halo = exp(-length(d) / 13.0) * 0.7;
  float rays = exp(-abs(d.y) / 1.1 - abs(d.x) / 28.0) + exp(-abs(d.x) / 1.1 - abs(d.y) / 22.0);
  return mix(tint, vec3(1.0), core * 0.5) * (core + halo + rays * 0.6) * pulse * power;
}

// ---- Earth ---------------------------------------------------------------------------------

uniform sampler2D earthColor;   // satellite colour, with shaded relief and sea-floor depth (sRGB)
uniform sampler2D earthData;    // r = water, g = city lights
uniform float earthMix;         // 0 until the maps have loaded, then 1

// Orientation: tipped so the northern hemisphere faces us, and turning eastwards like the real
// Earth, starting over the Atlantic
const float EARTH_TILT = 0.22;
const float EARTH_START = -0.66;     // longitude in view at the start, in radians (about 38 deg west)
const vec3 SUN = vec3(-0.15, 0.85, 0.5);

// Equirectangular map lookup with no seam at the date line. Where u wraps, mipmapping would pick
// the blurriest level along a 1px line, so near the wrap read a copy shifted by half a turn instead.
vec4 equirect(sampler2D map, vec2 uv){
  vec4 a = texture2D(map, uv);
  vec4 b = texture2D(map, vec2(fract(uv.x + 0.5) + 0.5, uv.y));
  return mix(a, b, step(0.25, abs(uv.x - 0.5)));
}

// One route of the network: a fine great-circle line between two hubs, with a pulse of light that
// travels along it now and then. n = the route's plane, a = start, t = heading at a, len = length.
vec3 route(vec3 p, vec3 n, vec3 a, vec3 t, float len, float phase, float px){
  float d = dot(p, n) * px;                                 // distance from the line, in pixels
  float along = atan(dot(p, t), dot(p, a));                 // how far along it, in radians
  float span = smoothstep(0.0, 0.03, along) * (1.0 - smoothstep(len - 0.03, len, along));
  float head = mod(time * 0.07 + phase, len + 1.2);         // the pulse; rests between runs
  float e = (along - head) * px / 18.0;
  float line = exp(-d * d / 0.45);
  // brightest where it leaves and reaches its hubs, fading out mid-way
  float ends = 0.35 + 0.65 * (1.0 - sin(3.1415927 * clamp(along / len, 0.0, 1.0)));
  return (vec3(0.36, 0.66, 1.0) * line * 0.15 * ends + vec3(0.30, 0.45, 1.0) * exp(-abs(d) / 3.0) * 0.025 * ends
        + vec3(0.75, 0.92, 1.0) * line * exp(-e * e) * 0.75) * span;
}

// A hub city: a small, warm point of light
vec3 hub(vec3 p, vec3 c, float px){
  float d = length(p - c) * px;
  return vec3(1.0, 0.74, 0.42) * (exp(-d * d / 1.6) * 0.85 + exp(-d / 4.5) * 0.12);
}

${EARTH_NETWORK_GLSL}

// Earth, for a pixel inside the disc: a real planet first (satellite colour, oceans, relief,
// weather), a connected one second (faint city lights and a few routes between hubs)
vec3 planet(vec2 q){
  vec3 n = vec3(q.x, -q.y, sqrt(max(1.0 - dot(q, q), 0.0)));
  // tip the globe towards the viewer, then turn it
  float spin = EARTH_START - time * 0.022 + pointer.x * 0.12;
  vec3 p = vec3(n.x, cos(EARTH_TILT) * n.y - sin(EARTH_TILT) * n.z, sin(EARTH_TILT) * n.y + cos(EARTH_TILT) * n.z);
  p = vec3(cos(spin) * p.x + sin(spin) * p.z, p.y, -sin(spin) * p.x + cos(spin) * p.z);

  // latitude and longitude to map position (the maps run from 180 W to 180 E, north at the top)
  vec2 uv = vec2(atan(p.x, p.z) / 6.2831853 + 0.5, 0.5 - asin(clamp(p.y, -1.0, 1.0)) / 3.1415927);
  vec3 photo = equirect(earthColor, uv).rgb;                // sRGB
  vec3 data = equirect(earthData, uv).rgb;
  float water = smoothstep(0.35, 0.65, data.r);

  // Grade the satellite image into the scene.
  // Oceans: the image's sea-floor detail, remapped between a deep navy and a gentle shelf blue
  float depth = smoothstep(0.08, 0.75, photo.b);
  vec3 sea = mix(vec3(0.010, 0.048, 0.20), vec3(0.025, 0.14, 0.44), depth * depth * (3.0 - 2.0 * depth));
  // Land: natural colours with softer contrast (so forests don't sink to black), cooled, with a
  // breath of the scene's blue in the shadows
  vec3 ground = pow(photo, vec3(1.5));
  float luma = dot(ground, vec3(0.2126, 0.7152, 0.0722));
  vec3 land = mix(vec3(luma), ground, 0.62) * vec3(0.86, 0.93, 1.08);
  land = land / (1.0 + land * 1.2) + vec3(0.008, 0.020, 0.045);
  vec3 col = mix(land, sea, water);
  col = mix(vec3(0.006, 0.03, 0.16), col, earthMix);       // a plain deep-blue globe until the maps load

  // weather: wispy cloud fields, stretched east-west like real weather systems, drifting slowly
  // and a little heavier towards the storm belts
  vec3 w = vec3(p.x * 2.2, p.y * 5.0, p.z * 2.2) + vec3(time * 0.004, 0.0, time * 0.003);
  float cloud = fbm3(w * 1.9 + fbm3(w * 0.9 + 5.0) * 2.2);
  cloud = smoothstep(0.54, 0.8, cloud) * (0.7 + 0.3 * noise3(w * 9.0));
  cloud *= (0.5 + 0.5 * smoothstep(0.1, 0.65, abs(p.y))) * 0.5;
  col *= 1.0 - cloud * 0.35;                                // their shade on the ground

  // light from above, as before
  vec3 sun = normalize(SUN);
  float light = 0.34 + 0.58 * clamp(dot(n, sun), 0.0, 1.0);
  col *= light;
  // a soft sheen where the oceans catch the light
  float sheen = pow(max(dot(n, normalize(sun + vec3(0.0, 0.0, 1.0))), 0.0), 36.0);
  col += vec3(0.30, 0.52, 1.0) * sheen * water * (1.0 - cloud) * 0.18 * earthMix;
  col = mix(col, vec3(0.70, 0.80, 1.0) * light, cloud);

  // the connected planet: faint city lights and a few routes between hubs
  float seen = smoothstep(0.05, 0.4, n.z);
  col += vec3(1.0, 0.62, 0.30) * pow(data.g, 1.6) * (1.0 - water) * 0.35 * earthMix;
  col += network(p, R * stage.z) * seen;

  // atmosphere seen across the surface, blue on the left and violet on the right
  float f = 1.0 - n.z;
  vec3 air = mix(vec3(0.05, 0.50, 1.0), vec3(0.62, 0.18, 1.0), smoothstep(-0.05, 0.75, q.x));
  col += air * (pow(f, 3.3) * 1.35 + pow(f, 9.0) * 1.2);
  return col;
}

void main(){
  vec2 px = vec2(gl_FragCoord.x / scale, res.y - gl_FragCoord.y / scale);
  vec2 s = (px - stage.xy) / stage.z;
  vec2 far = px + pointer * vec2(-14.0, -10.0);

  // deep space: indigo base with blue and violet nebulae
  vec3 col = vec3(0.004, 0.006, 0.042);
  vec2 n = s * 2.2 + pointer * 0.05 + vec2(time * 0.004, 0.0);
  float cloudA = fbm2(n + fbm2(n * 1.7) * 1.4);
  float cloudB = fbm2(n * 1.4 + 7.3 + cloudA);
  float spread = exp(-dot((s - vec2(0.55, 0.30)) * vec2(0.9, 1.35), (s - vec2(0.55, 0.30)) * vec2(0.9, 1.35)) * 1.7);
  col += vec3(0.012, 0.07, 0.48) * smoothstep(0.38, 0.88, cloudA) * (0.14 + spread * 0.75);
  col += vec3(0.26, 0.02, 0.55) * smoothstep(0.48, 0.90, cloudB) * (0.08 + spread * 0.65) * smoothstep(0.15, 0.85, s.x);
  col += vec3(0.02, 0.045, 0.30) * spread * 0.22;
  // a diagonal river of dust
  float river = exp(-pow((s.y - 0.52 + (s.x - 0.5) * 0.62) / 0.085, 2.0));
  col += mix(vec3(0.05, 0.28, 0.9), vec3(0.5, 0.12, 0.95), s.x) * river * pow(fbm2(s * 11.0), 2.0) * 1.15;

  col += stars(far, 13.0, 0.17, 0.75, 0.0) * 0.75;
  col += stars(far + 91.0, 31.0, 0.20, 1.15, 0.0);
  col += stars(far + 17.0, 97.0, 0.16, 1.5, 0.45);
  col += stars(far, 5.0, 0.07, 0.6, 0.0) * smoothstep(0.35, 0.8, cloudA) * 0.8;

  vec2 q = (s - CENTRE + pointer * 0.008) / R;
  float r = length(q);
  float edge = (r - 1.0) * R * stage.z; // pixels outside the horizon
  float disc = smoothstep(0.8, -0.8, edge);
  if (disc > 0.0) col = mix(col, planet(q / max(r, 1.0)), disc);

  // horizon: white-hot line, electric blue band and a wide violet haze
  vec3 air = mix(vec3(0.04, 0.48, 1.0), vec3(0.62, 0.16, 1.0), smoothstep(-0.05, 0.75, q.x));
  float top = 0.55 + 0.45 * smoothstep(0.1, -0.75, q.y);
  float o = max(edge, 0.0), in_ = max(-edge, 0.0);
  col += vec3(0.65, 0.88, 1.0) * exp(-abs(edge) / 2.2) * 1.15 * top;
  col += air * (exp(-o / 10.0) * (1.0 - disc) * 1.15 + exp(-in_ / 8.0) * disc * 0.75) * top;
  col += air * exp(-o / 24.0) * (1.0 - disc) * 0.36 * top;
  col += mix(air, vec3(0.12, 0.10, 0.9), 0.5) * exp(-o / 80.0) * (1.0 - disc) * 0.10;

  // neon orbit trails
  col += orbit(s, vec2(0.405, 0.150), vec2(0.335, 0.108), -0.17, vec3(0.04, 0.45, 1.0), 0.055);
  col += orbit(s, vec2(0.485, 0.250), vec2(0.445, 0.095), 0.12, vec3(0.62, 0.10, 1.0), -0.042);
  col += orbit(s, vec2(0.360, 0.180), vec2(0.285, 0.070), 0.06, vec3(0.16, 0.30, 1.0), 0.08) * 0.65;
  col += orbit(s, vec2(0.520, 0.130), vec2(0.285, 0.098), 0.09, vec3(0.50, 0.14, 1.0), -0.065) * 0.55;
  // sweeping light below the planet's flanks
  col += orbit(s, vec2(0.50, 0.30), vec2(0.78, 0.36), 0.30, vec3(0.20, 0.16, 1.0), 0.03) * 0.30;

  col += beacon(s, vec2(0.330, 0.368), vec3(0.15, 0.55, 1.0), 1.7);
  col += beacon(s, vec2(0.047, 0.246), vec3(0.65, 0.15, 1.0), 0.75);
  col += beacon(s, vec2(0.905, 0.100), vec3(0.20, 0.45, 1.0), 0.45);
  col += beacon(s, vec2(0.790, 0.255), vec3(0.65, 0.20, 1.0), 0.40);
  // violet light spilling from behind the astronaut
  vec2 a = (s - vec2(0.68, 0.30)) * vec2(1.0, 1.25);
  col += vec3(0.18, 0.04, 0.55) * exp(-dot(a, a) * 24.0) * 0.30;

  // calm the area behind the headline so the text stays readable
  float shade = side > 0.5 ? smoothstep(stage.x - 190.0, stage.x + 90.0, px.x)
                           : smoothstep(stage.y - 90.0, stage.y + 40.0, px.y);
  float keep = side > 0.5 ? max(shade, smoothstep(stage.y + stage.z * 0.50, stage.y + stage.z * 0.66, px.y) * 0.45) : shade;
  col += vec3(0.010, 0.016, 0.085) * (1.0 - keep);
  col *= mix(side > 0.5 ? 0.55 : 0.70, 1.0, keep);

  // filmic roll-off keeps highlights coloured instead of clipping to white
  col = 1.0 - exp(-col * 1.5);
  col = mix(vec3(dot(col, vec3(0.25, 0.60, 0.15))), col, 1.18);
  col = max(col, 0.0);
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.25); // gentle contrast
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
`;
