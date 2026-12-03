import { COMMON_GLSL } from './common';

/**
 * A floating holographic screen is two layers: a slab of glass, and the dashboard art floating
 * just in front of it.
 *
 * The glass: a tinted, slightly frosted body that's brighter towards the top, a crisp line of light
 * just inside its outline, a bevel that glows where it catches the light, Fresnel brightening at
 * grazing angles, and soft reflections of the scene's light sliding over it as it turns.
 */
export const SLAB_VERTEX = /* glsl */ `
varying vec3 vLocal;
varying vec3 vNormalL;
varying vec3 vWorld;
varying vec3 vNormalW;
void main(){
  vLocal = position;
  vNormalL = normal;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const SLAB_FRAGMENT = /* glsl */ `
${COMMON_GLSL}
uniform vec2 uSize;     // the slab's outline: width, height
uniform float uRadius;  // its corner radius
uniform float uOpacity;
uniform float uTime;
uniform float uSeed;
uniform float uPulse;
varying vec3 vLocal;
varying vec3 vNormalL;
varying vec3 vWorld;
varying vec3 vNormalW;

float roundedBox(vec2 p, vec2 b, float r){
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main(){
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(cameraPosition - vWorld);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 4.0);
  float bevel = 1.0 - smoothstep(0.5, 0.95, abs(vNormalL.z)); // the rounded edge all round
  float d = roundedBox(vLocal.xy, uSize * 0.5, uRadius);        // 0 on the outline, < 0 inside
  vec3 tint = accent(diagonal(vWorld) * 0.85 + 0.08);

  // the body: deep blue glass, lighter towards the top
  float y = clamp(vLocal.y / uSize.y + 0.5, 0.0, 1.0);
  vec3 body = mix(vec3(0.015, 0.035, 0.15), vec3(0.06, 0.13, 0.36), y);
  float cover = 0.36 + fres * 0.3;

  // light caught by the edges: a crisp line just inside the outline, and the bevel itself
  float line = exp(-abs(d + 0.016) * 240.0);
  float glow = exp(-abs(d) * 30.0) * 0.16;

  // reflections of the scene's light, and a slow sheen crossing the glass
  vec3 R = reflect(-V, N);
  float strips = exp(-pow((R.y - 0.3) * 5.0, 2.0)) * 0.55 + exp(-pow((R.x + 0.45) * 4.0, 2.0)) * 0.3;
  float s = (vLocal.x + vLocal.y * 0.6) / uSize.x - (fract(uTime * 0.045 + uSeed) * 4.0 - 2.0);
  float sheen = exp(-s * s * 18.0);

  vec3 emission = tint * (line * 0.85 + glow + bevel * (0.3 + fres * 0.9))
                + HOT * (strips * (0.04 + fres * 0.55) + sheen * 0.06);
  emission *= (vNormalL.z < -0.5 ? 0.45 : 1.0) * (1.0 + uPulse * 0.6);
  vec3 c = body * cover + emission;
  gl_FragColor = vec4(c, min(max(cover, max3(c)), 1.0)) * uOpacity;
}`;

/**
 * The dashboard art: one cell of the panel atlas (drawn with Canvas 2D, uploaded premultiplied),
 * with a scan line sweeping down it, faint display lines and a slight flicker.
 */
export const PANEL_VERTEX = /* glsl */ `
uniform vec4 uRect; // the panel's cell in the atlas: x, y, width, height in UV space
varying vec2 vUv;
varying vec2 vAtlas;
varying vec3 vWorld;
void main(){
  vUv = uv;
  vAtlas = uRect.xy + uv * uRect.zw;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const PANEL_FRAGMENT = /* glsl */ `
${COMMON_GLSL}
uniform sampler2D uAtlas;
uniform float uTime;
uniform float uOpacity;
uniform float uSeed;
uniform float uPulse;
varying vec2 vUv;
varying vec2 vAtlas;
varying vec3 vWorld;
void main(){
  vec4 t = texture2D(uAtlas, vAtlas); // premultiplied
  float scan = fract(uTime * 0.16 + uSeed);
  float sweep = exp(-pow((1.0 - vUv.y - scan) * 12.0, 2.0));
  float lines = 0.9 + 0.1 * sin(vUv.y * 300.0);
  float flicker = 0.96 + 0.04 * sin(uTime * 19.0 + uSeed * 40.0) * sin(uTime * 6.1 + uSeed * 9.0);
  vec3 c = t.rgb * lines * flicker * (1.0 + sweep * 0.4 + uPulse * 0.5);
  c += accent(diagonal(vWorld)) * sweep * t.a * 0.15;
  gl_FragColor = vec4(c, min(max(t.a, max3(c)), 1.0)) * uOpacity;
}`;
