/**
 * The "connected planet" layer drawn over the Earth: a few major hubs joined by great-circle routes.
 * Deliberately sparse, so the planet reads as a real one first. Edit freely: hubs are
 * [latitude, longitude] in degrees, and each route joins two hubs by name.
 * The shader code for the layer is generated from these lists (see `EARTH_NETWORK_GLSL`).
 */
export const HUBS = {
  'New York': [40.71, -74.01],
  'Los Angeles': [34.05, -118.24],
  'Mexico City': [19.43, -99.13],
  'São Paulo': [-23.55, -46.63],
  London: [51.51, -0.13],
  Frankfurt: [50.11, 8.68],
  Moscow: [55.76, 37.62],
  Lagos: [6.52, 3.38],
  Cairo: [30.04, 31.24],
  Johannesburg: [-26.2, 28.05],
  Dubai: [25.2, 55.27],
  Mumbai: [19.08, 72.88],
  Singapore: [1.35, 103.82],
  'Hong Kong': [22.32, 114.17],
  Tokyo: [35.68, 139.69],
  Sydney: [-33.87, 151.21],
} as const satisfies Record<string, readonly [number, number]>;

type Hub = keyof typeof HUBS;

export const ROUTES: readonly (readonly [Hub, Hub])[] = [
  ['Los Angeles', 'New York'],
  ['New York', 'London'],
  ['New York', 'São Paulo'],
  ['Los Angeles', 'Mexico City'],
  ['Mexico City', 'São Paulo'],
  ['São Paulo', 'Lagos'],
  ['London', 'Frankfurt'],
  ['London', 'Lagos'],
  ['Frankfurt', 'Moscow'],
  ['Frankfurt', 'Cairo'],
  ['Lagos', 'Johannesburg'],
  ['Cairo', 'Dubai'],
  ['Dubai', 'Mumbai'],
  ['Mumbai', 'Singapore'],
  ['Singapore', 'Hong Kong'],
  ['Hong Kong', 'Tokyo'],
  ['Singapore', 'Sydney'],
  ['Tokyo', 'Los Angeles'],
];

type Vec3 = readonly [number, number, number];

/** Point on the unit globe, in the frame the shader uses: y = north pole, longitude 0 along +z, east along +x. */
function onGlobe([lat, lon]: readonly [number, number]): Vec3 {
  const phi = (lat * Math.PI) / 180;
  const lambda = (lon * Math.PI) / 180;
  return [Math.cos(phi) * Math.sin(lambda), Math.sin(phi), Math.cos(phi) * Math.cos(lambda)];
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a);
  return [a[0] / l, a[1] / l, a[2] / l];
};
const glslFloat = (x: number) => x.toFixed(6);
const glslVec3 = (a: Vec3) => `vec3(${a.map(glslFloat).join(', ')})`;

/**
 * GLSL for `vec3 network(vec3 p, float px)`: the routes and hubs at globe point `p`, where `px` is
 * the planet radius in pixels. Each route's plane, heading and length are worked out here, so the
 * shader only does a few dot products per route. Needs `route()` and `hub()` from the shader.
 */
export const EARTH_NETWORK_GLSL = (() => {
  const routes = ROUTES.map(([from, to], i) => {
    const a = onGlobe(HUBS[from]);
    const b = onGlobe(HUBS[to]);
    const plane = normalize(cross(a, b));
    const heading = cross(plane, a);
    const length = Math.acos(Math.min(1, Math.max(-1, dot(a, b))));
    const phase = ((i * 0.618034) % 1) * (length + 1.2); // spread the pulses out
    return `  c += route(p, ${glslVec3(plane)}, ${glslVec3(a)}, ${glslVec3(heading)}, ${glslFloat(length)}, ${glslFloat(phase)}, px);`;
  });
  const hubs = [...new Set(ROUTES.flat())].map((name) => `  c += hub(p, ${glslVec3(onGlobe(HUBS[name]))}, px);`);
  return ['vec3 network(vec3 p, float px){', '  vec3 c = vec3(0.0);', ...routes, ...hubs, '  return c;', '}'].join('\n');
})();
