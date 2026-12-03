/**
 * Layout of the About scene, in world units. The camera looks at the cube from slightly above,
 * the way the reference art does; everything else is placed around it, inside the scene's box
 * (about ±3.8 units across at the cube's depth), so nothing drifts under the text beside it.
 */

export type Vec3 = readonly [number, number, number];

export const CAMERA = {
  fov: 30,
  position: [0, 1.25, 12.6] as Vec3,
  target: [0, 0.1, 0] as Vec3,
  /** How far the camera slides with the pointer (x, y), for parallax. */
  parallax: [0.8, 0.42] as const,
};

export const CUBE = {
  center: [0, 0.35, 0] as Vec3,
  size: 2.45,
  /** Rounding of the glass block's edges. */
  bevel: 0.08,
  /** Radius of the neon tubes along the edges (their halo; the bright core is a fraction of it). */
  edge: 0.075,
  /** Resting pose: a little turned and tipped back to show the top. */
  pose: [0.3, 0.45, 0] as Vec3,
};

/**
 * The cube's slow hover, in world units. The Earth and the orbits share it, so the Earth stays
 * exactly centred in the glass.
 */
export function hover(t: number): number {
  return Math.sin(t * 0.55 + 1.2) * 0.05;
}

export const EARTH = {
  /** Well inside the cube's half-size (1.225), so it's clearly enclosed. */
  radius: 0.8,
  /** Axial tilt, radians. */
  tilt: 0.41,
  /** Direction to the key light (the cube's cyan side, upper left), world space. */
  sun: [-0.85, 0.45, 0.4] as Vec3,
  maps: {
    color: '/images/earth/earth-color-2048.webp',
    /** r = water, g = city lights */
    data: '/images/earth/earth-data-2048.webp',
  },
};

export interface RingSpec {
  radius: number;
  /** Radius of the tube, i.e. of its halo. */
  tube: number;
  /** Tilt of the ring's plane: [x (towards the viewer), z (roll)] radians. */
  tilt: readonly [number, number];
  /** How far the tilt sways, and how fast (radians per second). */
  sway: number;
  swaySpeed: number;
  /** Turn within its own plane, radians per second (sign = direction). */
  spin: number;
  /** Shift along the accent gradient. */
  hue: number;
  brightness: number;
  comets: number;
  cometSpeed: number;
  /** Glowing particles riding the ring. */
  sparks: number;
}

/**
 * Three orbits, nested so they don't cut across each other: each wider one is also a little
 * taller, and they lean at slightly different angles. The outermost is the faintest, so it reads
 * as further away.
 */
export const RINGS: readonly RingSpec[] = [
  { radius: 2.45, tube: 0.06, tilt: [0.43, 0.12], sway: 0.02, swaySpeed: 0.13, spin: 0.16, hue: 0.12, brightness: 0.62, comets: 1, cometSpeed: 0.07, sparks: 4 },
  { radius: 3.05, tube: 0.07, tilt: [0.34, 0.08], sway: 0.02, swaySpeed: 0.1, spin: -0.1, hue: -0.04, brightness: 0.85, comets: 1, cometSpeed: -0.045, sparks: 6 },
  { radius: 3.7, tube: 0.06, tilt: [0.29, 0.04], sway: 0.015, swaySpeed: 0.07, spin: 0.06, hue: 0.06, brightness: 0.5, comets: 1, cometSpeed: 0.03, sparks: 4 },
];

export const PLATFORM = {
  y: -2.2,
  radius: 3.2,
};

export const LAPTOP = {
  /** In front of the cube's lowest corner whichever way the cube has turned, so it never cuts into the glass. */
  position: [0.3, -2.02, 2.55] as Vec3,
  /** Turned three-quarters on, so the display, keys and trackpad all show. */
  yaw: 0.62,
  scale: 0.56,
  /** How far the lid leans back from upright, radians. */
  lidTilt: 0.3,
};

export type PanelKind = 'analytics' | 'gauge' | 'bars' | 'radar' | 'map' | 'neural' | 'code' | 'stats';

export interface PanelSpec {
  kind: PanelKind;
  position: Vec3;
  /** Height in world units; width follows the panel's art. */
  height: number;
  /** Turn towards the cube, radians. */
  yaw: number;
  /** Offsets its floating motion. */
  seed: number;
}

export const PANELS: readonly PanelSpec[] = [
  // left
  { kind: 'gauge', position: [-2.85, -0.38, 1.0], height: 1.06, yaw: 0.42, seed: 0.1 },
  { kind: 'analytics', position: [-2.75, 1.27, 0.2], height: 0.8, yaw: 0.36, seed: 0.37 },
  { kind: 'radar', position: [-1.85, -0.92, 2.1], height: 0.58, yaw: 0.3, seed: 0.71 },
  { kind: 'stats', position: [-2.8, -1.55, 2.15], height: 0.4, yaw: 0.45, seed: 0.53 },
  // right
  { kind: 'bars', position: [2.7, 1.3, 0.1], height: 0.8, yaw: -0.38, seed: 0.23 },
  { kind: 'map', position: [2.8, -0.05, 0.8], height: 0.84, yaw: -0.44, seed: 0.89 },
  { kind: 'code', position: [2.15, -1.02, 2.05], height: 0.68, yaw: -0.3, seed: 0.61 },
  // behind the cube, seen through (and bent by) the glass
  { kind: 'neural', position: [-1.2, 2.0, -2.4], height: 0.86, yaw: 0.12, seed: 0.05 },
];

/** Panels further back than this are drawn before the glass, so the cube refracts them. */
export const BEHIND_GLASS_Z = -1;
