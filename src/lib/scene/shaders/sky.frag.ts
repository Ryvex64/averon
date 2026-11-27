import { NOISE_GLSL } from '../../gl/glsl/noise';
import { STARS_GLSL } from '../../gl/glsl/stars';

/**
 * Fragment shader for the page's one sky, behind the hero and every section: the hero's indigo base,
 * Webb nebulae (starless crops of the Cosmic Cliffs) and the hero's star layers, with the hero's
 * tone curve. Opaque; everything else on the page is drawn over it.
 */
export const SKY_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec2 res;        // canvas (window) size in CSS pixels
uniform float scale;     // device pixels per CSS pixel
uniform float drift;     // how far the sky has drifted with scrolling, in CSS pixels
uniform float time;
uniform vec2 pointer;    // pointer over the window, -0.5 to 0.5
uniform vec4 planet;     // the hero's Earth in window pixels: centre x, centre y, radius; w: the hero's bottom edge
uniform vec4 nebRect[4]; // each nebula's place in window pixels: x, y, width, height
uniform vec4 nebInfo[4]; // x: which photo (0 hero, 1 cliffs, 2 ridge), y: strength, z: 1 when mirrored
uniform sampler2D nebHero, nebCliffs, nebRidge;

${NOISE_GLSL}

${STARS_GLSL}

// The light of one nebula; the photos hold the hue in rgb and the strength in alpha
vec4 nebula(vec2 p, vec4 rect, vec4 info){
  vec2 uv = (p - rect.xy) / rect.zw;
  if (info.y <= 0.0 || uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(0.0);
  if (info.z > 0.5) uv.x = 1.0 - uv.x;
  vec4 t = info.x < 0.5 ? texture2D(nebHero, uv) : (info.x < 1.5 ? texture2D(nebCliffs, uv) : texture2D(nebRidge, uv));
  return vec4(t.rgb * t.a, t.a) * info.y;
}

void main(){
  vec2 p = vec2(gl_FragCoord.x / scale, res.y - gl_FragCoord.y / scale);
  vec2 far = p + vec2(0.0, drift) + pointer * vec2(-14.0, -10.0);

  // deep space: indigo, Webb's nebulae, then the stars (the finest only inside the nebulae)
  const vec3 BASE = vec3(0.004, 0.006, 0.042);
  vec3 col = BASE;
  vec4 neb = vec4(0.0);
  for (int i = 0; i < 4; i++) neb += nebula(p, nebRect[i], nebInfo[i]);
  col += neb.rgb;
  col += stars(far, 13.0, 0.17, 0.75, 0.0) * 0.75;
  col += stars(far + 91.0, 31.0, 0.20, 1.15, 0.0);
  col += stars(far + 17.0, 97.0, 0.16, 1.5, 0.45);
  col += stars(far, 5.0, 0.07, 0.6, 0.0) * smoothstep(0.08, 0.5, neb.a) * 0.8;

  // The hero's Earth hides the sky behind it. It fades out over the hero's bottom edge, so keep its
  // patch of sky dark there too, and let that fade away a little further down.
  float behind = smoothstep(30.0, -60.0, length(p - planet.xy) - planet.z); // a soft edge: shadow, not a cut-out
  behind *= 1.0 - smoothstep(planet.w - 40.0, planet.w + 160.0, p.y);
  col = mix(col, BASE, behind);

  // the hero's filmic roll-off
  col = 1.0 - exp(-col * 1.5);
  col = mix(vec3(dot(col, vec3(0.25, 0.60, 0.15))), col, 1.18);
  col = max(col, 0.0);
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.25);
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  gl_FragColor = vec4(col, 1.0);
}
`;
