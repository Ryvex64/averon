/**
 * `stars(px, cellSize, density, size, flare)`: one layer of twinkling stars on a pixel grid.
 *
 * Needs `hash` (see `NOISE_GLSL`) and a `time` value (a uniform, or a constant for a still frame).
 * Each star is drawn only inside its own grid cell, so a tile whose size is a whole number of cells
 * repeats without seams. The text is part of the hero's space shader, whose output must stay
 * unchanged, so edit it only together with a pixel check.
 */
export const STARS_GLSL = /* glsl */ `// A layer of twinkling stars on a pixel grid; the brightest get cross flares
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
}`;
