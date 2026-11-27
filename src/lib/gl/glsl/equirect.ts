/**
 * `equirect(map, uv)`: a lookup into an equirectangular (longitude/latitude) Earth map with no
 * seam at the date line. The text is part of the hero's space shader, whose output must stay
 * unchanged, so edit it only together with a pixel check.
 */
export const EQUIRECT_GLSL = /* glsl */ `// Equirectangular map lookup with no seam at the date line. Where u wraps, mipmapping would pick
// the blurriest level along a 1px line, so near the wrap read a copy shifted by half a turn instead.
vec4 equirect(sampler2D map, vec2 uv){
  vec4 a = texture2D(map, uv);
  vec4 b = texture2D(map, vec2(fract(uv.x + 0.5) + 0.5, uv.y));
  return mix(a, b, step(0.25, abs(uv.x - 0.5)));
}`;
