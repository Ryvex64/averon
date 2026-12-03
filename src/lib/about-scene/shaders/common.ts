/**
 * GLSL shared by the About scene's shaders.
 *
 * Colours are display (sRGB) values, as in the hero's shaders: these materials write their colours
 * straight to the canvas, with no tone mapping or colour-space encoding. Textures they sample are
 * uploaded without colour-space conversion for the same reason.
 */
export const COMMON_GLSL = /* glsl */ `
const vec3 CYAN = vec3(0.200, 0.827, 0.984);    // #33d3fb
const vec3 SKY = vec3(0.392, 0.702, 0.980);     // #64b3fa
const vec3 PERI = vec3(0.561, 0.600, 0.976);    // #8f99f9
const vec3 VIOLET = vec3(0.694, 0.404, 0.976);  // #b167f9
const vec3 MAGENTA = vec3(0.878, 0.251, 0.973); // #e040f8
const vec3 HOT = vec3(0.86, 0.95, 1.0);         // the white-hot core of a neon line

float max3(vec3 c){ return max(c.r, max(c.g, c.b)); }

// The site's accent gradient (--accent): 0 = cyan, through periwinkle and violet, 1 = magenta
vec3 accent(float k){
  k = clamp(k, 0.0, 1.0) * 4.0;
  vec3 c = mix(CYAN, SKY, clamp(k, 0.0, 1.0));
  c = mix(c, PERI, clamp(k - 1.0, 0.0, 1.0));
  c = mix(c, VIOLET, clamp(k - 2.0, 0.0, 1.0));
  return mix(c, MAGENTA, clamp(k - 3.0, 0.0, 1.0));
}

// The scene is lit cyan from the upper left and magenta from the lower right, like the hero.
// Where a world point falls on that diagonal, 0 to 1.
float diagonal(vec3 w){ return clamp(0.5 + w.x * 0.17 - w.y * 0.11, 0.0, 1.0); }

// Light added to the canvas. Its alpha is its brightest channel, so the canvas stays valid
// premultiplied alpha and glows over the page's sky the way a screen blend would.
vec4 light(vec3 c){ return vec4(c, min(max3(c), 1.0)); }
`;

/** Vertex shader for meshes whose fragment shader works in world space. */
export const WORLD_VERTEX = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec2 vUv;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

/** Vertex shader for a unit quad drawn facing the camera, `uSize` world units across. */
export const BILLBOARD_VERTEX = /* glsl */ `
uniform float uSize;
varying vec2 vUv;
void main(){
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mv.xy += position.xy * uSize;
  gl_Position = projectionMatrix * mv;
}`;
