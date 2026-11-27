import { EQUIRECT_GLSL } from '../../gl/glsl/equirect';

/**
 * Fragment shader for the holographic AI cube.
 *
 * Everything is analytic, no meshes: a ray-vs-cube test, neon edge lines, glass faces with
 * circuit traces, a nested inner frame, orbiting light trails, 34 particles, and the "AI" label
 * extruded in eight layers from the `label` texture (red = letters, green = glow).
 */
export const HOLO_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec2 res;
uniform float time, burst;
uniform mat3 rot, innerRot;
uniform sampler2D label;

const float CAM = 6.0;   // camera distance
const float VIEW = 1.35; // half width of the view at the cube centre
const vec3 CYAN = vec3(0.05, 0.52, 1.0);
const vec3 BLUE = vec3(0.01, 0.11, 1.0);
const vec3 VIOLET = vec3(0.55, 0.06, 1.0);

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// Distance between the view ray and a segment, plus position along both
vec3 raySeg(vec3 o, vec3 d, vec3 a, vec3 b){
  vec3 u = b - a, w = o - a;
  float du = dot(d, u);
  float s = clamp((dot(u, w) - du * dot(d, w)) / max(dot(u, u) - du * du, 0.0001), 0.0, 1.0);
  vec3 q = a + s * u - o;
  float t = dot(q, d);
  return vec3(length(q - t * d), t, s);
}

// A neon tube: white-hot core, saturated halo, wide soft bloom
vec3 neon(vec3 o, vec3 d, vec3 a, vec3 b, float tIn, float id){
  vec3 r = raySeg(o, d, a, b);
  vec3 wp = rot * mix(a, b, r.z);
  vec3 tint = mix(CYAN, VIOLET, smoothstep(-0.35, 0.65, wp.x * 0.8 - wp.y * 0.7));
  float front = (tIn < 0.0 || r.y < tIn + 0.04) ? 1.0 : 0.42;
  float flow = 1.0 + 1.3 * pow(0.5 + 0.5 * sin(r.z * 5.0 - time * 2.2 + id * 1.7), 10.0);
  float core = exp(-pow(r.x / 0.0085, 2.0));
  float halo = exp(-r.x / 0.029);
  float bloom = exp(-r.x * 8.5);
  return (vec3(0.65, 0.85, 1.0) * core * 1.35 * flow + tint * halo * 0.92 * flow + mix(tint, BLUE, 0.45) * bloom * 0.10) * front;
}

// One glass face: tinted body, bevelled rim, second inner frame, circuitry, reflections
vec3 face(vec3 p, vec3 n, vec3 d){
  vec2 f = abs(n.x) > 0.5 ? p.zy : (abs(n.y) > 0.5 ? p.xz : p.xy);
  float q = max(abs(f.x), abs(f.y)) * 2.0;
  vec3 wp = rot * p;
  vec3 tint = mix(BLUE, VIOLET, smoothstep(-0.5, 0.7, wp.x - wp.y));
  vec3 c = tint * (0.12 + 0.6 * pow(q, 7.0));
  c += CYAN * exp(-abs(q - 0.80) / 0.012) * 0.28;
  vec2 g = f * 7.0 + n.xy * 3.0 + n.z;
  vec2 cell = floor(g), l = abs(fract(g) - 0.5);
  float h = hash(cell);
  float trace = (h > 0.62 ? exp(-l.y / 0.035) : 0.0) + (h < 0.3 ? exp(-l.x / 0.035) : 0.0);
  trace += step(0.86, h) * exp(-length(fract(g) - 0.5) / 0.07) * 2.0;
  c += CYAN * trace * 0.10 * (0.6 + 0.4 * sin(time * 1.5 + h * 30.0));
  vec2 sg = f * 11.0 + n.zx * 5.0;
  float sh = hash(floor(sg) + 17.0);
  vec2 sk = fract(sg) - 0.5;
  float glint = step(0.85, sh) * (exp(-length(sk) / 0.05) + exp(-abs(sk.x) * 40.0 - abs(sk.y) * 6.0) * 0.5);
  c += vec3(0.65, 0.85, 1.0) * glint * (0.7 + 0.7 * sin(time * 2.0 + sh * 80.0));
  float sweep = f.x * 0.7 + f.y - sin(time * 0.45 + n.x * 2.0) * 0.55;
  c += vec3(0.45, 0.65, 1.0) * (exp(-sweep * sweep / 0.004) * 0.22 + exp(-pow(sweep - 0.22, 2.0) / 0.0006) * 0.14);
  c += mix(CYAN, VIOLET, 0.65) * pow(1.0 - abs(dot(n, d)), 2.0) * 0.32;
  return c * (0.88 + 0.12 * sin(wp.y * 130.0 - time * 4.0));
}

// Screen position of a world point
vec2 project(vec3 w){ return w.xy * CAM / (CAM - w.z) / VIEW; }

vec3 flare(vec2 uv, vec3 v){
  vec3 w = rot * v;
  vec2 k = uv - project(w);
  float glow = exp(-length(k) * 42.0) * 0.7;
  float star = exp(-abs(k.y) * 230.0 - abs(k.x) * 17.0) + exp(-abs(k.x) * 230.0 - abs(k.y) * 17.0);
  float tw = 0.65 + 0.35 * sin(time * 2.0 + dot(v, vec3(9.0, 17.0, 29.0)));
  return vec3(0.65, 0.85, 1.0) * (glow + star * 0.85) * tw * (w.z > 0.0 ? 1.0 : 0.35);
}

// Tilted ring of energy with a travelling comet
vec3 trail(vec3 ro, vec3 rd, vec3 n, float radius, float speed, vec3 tint, float tIn){
  n = normalize(n);
  float t = -dot(ro, n) / dot(rd, n);
  vec3 p = ro + t * rd;
  float e = abs(length(p) - radius);
  vec3 a = normalize(cross(n, vec3(0.0, 0.0, 1.0))), b = cross(n, a);
  float ph = fract(atan(dot(p, b), dot(p, a)) / 6.28318 - time * speed);
  float tail = pow(ph, 5.0) * smoothstep(1.0, 0.9, ph); // soft comet head, no seam
  float i = (exp(-e / 0.006) + exp(-e / 0.045) * 0.22) * (0.16 + tail * 1.5);
  return tint * i * ((tIn > 0.0 && t > tIn) ? 0.2 : 1.0);
}

void main(){
  vec2 uv = gl_FragCoord.xy / res * 2.0 - 1.0;
  vec3 ro = vec3(0.0, 0.0, CAM);
  vec3 rd = normalize(vec3(uv * VIEW, -CAM));
  vec3 o = ro * rot, d = rd * rot; // into cube space

  vec3 inv = 1.0 / d;
  vec3 t0 = (-0.5 - o) * inv, t1 = (0.5 - o) * inv;
  vec3 lo = min(t0, t1), hi = max(t0, t1);
  float tIn = max(max(lo.x, lo.y), lo.z), tOut = min(min(hi.x, hi.y), hi.z);
  bool hit = tOut > tIn;
  if (!hit) tIn = -1.0;

  vec3 col = vec3(0.0);

  // volumetric core
  float dc = length(o - dot(o, d) * d);
  col += mix(BLUE, VIOLET, 0.25 + 0.2 * sin(time)) * exp(-dc * dc * 6.0) * (0.42 + burst * 0.8);
  col += BLUE * exp(-dc * dc * 1.6) * 0.10;

  if (hit) {
    vec3 pf = o + d * tIn, pb = o + d * tOut;
    vec3 nf = step(vec3(0.4999), abs(pf)) * sign(pf);
    vec3 nb = step(vec3(0.4999), abs(pb)) * sign(pb);
    col += face(pb, nb, d) * 0.75 + face(pf, nf, d);
  }

  // nested inner frame, joined to the outer corners
  vec3 io = o * innerRot, id = d * innerRot;
  const float K = 0.33;
  for (int i = 0; i < 4; i++) {
    float a = (i == 0 || i == 2) ? -K : K, b = i < 2 ? -K : K;
    float x = raySeg(io, id, vec3(-K, a, b), vec3(K, a, b)).x;
    float y = raySeg(io, id, vec3(a, -K, b), vec3(a, K, b)).x;
    float z = raySeg(io, id, vec3(a, b, -K), vec3(a, b, K)).x;
    float line = exp(-x / 0.0065) + exp(-y / 0.0065) + exp(-z / 0.0065);
    float soft = exp(-x / 0.035) + exp(-y / 0.035) + exp(-z / 0.035);
    col += vec3(0.35, 0.7, 1.0) * line * 0.34 + mix(BLUE, VIOLET, 0.3) * soft * 0.11;
  }
  for (int i = 0; i < 8; i++) {
    vec3 c = vec3(mod(float(i), 2.0) < 0.5 ? -1.0 : 1.0, mod(floor(float(i) / 2.0), 2.0) < 0.5 ? -1.0 : 1.0, i < 4 ? -1.0 : 1.0);
    float k = raySeg(o, d, c * 0.5, innerRot * (c * K)).x;
    col += mix(CYAN, VIOLET, 0.2) * exp(-k / 0.006) * 0.3;
  }

  // outer neon edges
  for (int i = 0; i < 4; i++) {
    float a = (i == 0 || i == 2) ? -0.5 : 0.5, b = i < 2 ? -0.5 : 0.5;
    float k = float(i) * 3.0;
    col += neon(o, d, vec3(-0.5, a, b), vec3(0.5, a, b), tIn, k);
    col += neon(o, d, vec3(a, -0.5, b), vec3(a, 0.5, b), tIn, k + 1.0);
    col += neon(o, d, vec3(a, b, -0.5), vec3(a, b, 0.5), tIn, k + 2.0);
  }
  for (int i = 0; i < 8; i++) {
    float x = mod(float(i), 2.0) < 0.5 ? -0.5 : 0.5;
    float y = mod(floor(float(i) / 2.0), 2.0) < 0.5 ? -0.5 : 0.5;
    float z = i < 4 ? -0.5 : 0.5;
    col += flare(uv, vec3(x, y, z));
  }

  col += trail(ro, rd, vec3(0.18, 0.95, 0.30), 1.03, 0.16, CYAN, tIn);
  col += trail(ro, rd, vec3(-0.42, 0.86, 0.24), 1.17, -0.11, VIOLET, tIn);

  // light particles
  for (int i = 0; i < 34; i++) {
    float n = float(i);
    float h = hash(vec2(n, 3.1)), h2 = hash(vec2(n, 7.7));
    float a = n * 2.39996 + time * (0.08 + h * 0.22);
    float r = 0.7 + h2 * 0.55;
    vec3 w = vec3(cos(a) * r, (fract(h * 7.3 + time * 0.025 * (0.4 + h2)) - 0.5) * 2.1, sin(a) * r);
    float k = length(uv - project(w));
    float size = 0.005 + pow(h2, 3.0) * 0.011;
    float tw = 0.5 + 0.5 * sin(time * (1.0 + h * 3.0) + n);
    col += mix(CYAN, VIOLET, step(0.55, h)) * (exp(-k * k / (size * size)) + exp(-k * 55.0) * 0.25) * tw;
  }

  // extruded "AI", stacked from back to front
  float textGlow = 0.0;
  for (int i = 7; i >= 0; i--) {
    float z = 0.27 - float(i) * 0.022; // set inside the glass, near the centre
    float t = (z - o.z) / d.z;
    vec3 p = o + d * t;
    if (d.z < 0.0 && abs(p.x) < 0.5 && abs(p.y) < 0.5) {
      vec4 s = texture2D(label, p.xy + 0.5);
      vec3 ink = i == 0 ? mix(vec3(1.0), vec3(0.78, 0.9, 1.0), smoothstep(0.15, -0.2, p.y))
                        : mix(CYAN, BLUE, float(i) / 7.0) * (0.95 - float(i) * 0.07);
      col = mix(col, ink * (i == 0 ? 3.2 : 1.1), s.r);
      if (i == 0) textGlow = s.g;
    }
  }
  col += CYAN * textGlow * 0.9;

  col *= 1.0 - smoothstep(0.72, 0.99, length(uv));
  col = 1.0 - exp(-col * 1.25);
  float alpha = max(max(col.r, col.g), col.b);
  if (hit) alpha = max(alpha, 0.5);
  gl_FragColor = vec4(col, alpha);
}
`;

/** A holographic Earth inside the glass, drawn where the "AI" label would be. */
const GLOBE_GLSL = /* glsl */ `  // a holographic Earth: continents from the land mask, a graticule and a bright rim, with the
  // far side showing faintly through the near side. Radius 0.3 keeps it inside the inner frame.
  vec3 go = globeRot * o, gd = globeRot * d;
  float gb = dot(go, gd), gh = gb * gb - (dot(go, go) - 0.09);
  if (gh > 0.0) {
    float gs = sqrt(gh);
    for (int k = 0; k < 2; k++) {
      vec3 sp = (go + gd * (k == 0 ? gs - gb : -gs - gb)) / 0.3;
      vec2 guv = vec2(atan(sp.x, sp.z) / 6.2831853 + 0.5, 0.5 - asin(clamp(sp.y, -1.0, 1.0)) / 3.1415927);
      float landMask = 1.0 - smoothstep(0.35, 0.65, equirect(land, guv).r);
      float gx = abs(fract(guv.x * 12.0 + 0.5) - 0.5), gy = abs(fract(guv.y * 6.0 + 0.5) - 0.5);
      float grid = max(exp(-gx / 0.02), exp(-gy / 0.035));
      float fres = 1.0 - abs(dot(sp, gd));
      vec3 tint = mix(CYAN, VIOLET, smoothstep(-0.7, 0.7, sp.x * 0.7 - sp.y * 0.6));
      float glow = landMask * 0.6 + grid * 0.2 + pow(fres, 3.0) * 0.95 + 0.03;
      col += tint * glow * (k == 0 ? 0.25 : 0.8);
    }
  }

`;

/** Replaces the text from `start` up to (not including) `end`; throws if either is missing. */
function replaceBetween(source: string, start: string, end: string, replacement: string): string {
  const a = source.indexOf(start);
  const b = a < 0 ? -1 : source.indexOf(end, a);
  if (b < 0) throw new Error(`holo shader: can't find "${a < 0 ? start : end}"`);
  return source.slice(0, a) + replacement + source.slice(b);
}

/**
 * The cube's shader, with options. `label`: the extruded "AI". `globe`: a holographic Earth inside
 * instead, without the glowing core (it needs a `land` map, r = water, and a `globeRot` matrix).
 * The defaults return the hero's shader exactly as it is.
 */
export function holoFragment({ label = true, globe = false }: { label?: boolean; globe?: boolean } = {}): string {
  let s = HOLO_FRAGMENT;
  if (!label) s = replaceBetween(s, '  // extruded "AI"', '  col *= 1.0 - smoothstep(0.72, 0.99, length(uv));', '');
  if (globe) {
    s = replaceBetween(s, 'uniform sampler2D label;', '\n', 'uniform sampler2D land;\nuniform mat3 globeRot;');
    s = replaceBetween(s, '\nvoid main(){', '\nvoid main(){', `\n${EQUIRECT_GLSL}\n`);
    s = replaceBetween(s, '  // volumetric core', '  if (hit) {', '');
    s = replaceBetween(s, '  col *= 1.0 - smoothstep(0.72, 0.99, length(uv));', '  col *= 1.0 - smoothstep(0.72, 0.99, length(uv));', GLOBE_GLSL);
  }
  return s;
}
