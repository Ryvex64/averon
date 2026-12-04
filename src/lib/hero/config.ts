/**
 * The Earth's centre and radius, in stage widths from the stage's top-left corner. The hero shader
 * (shaders/space.frag.ts: CENTRE and R) has the same numbers written in: keep them equal.
 */
export const PLANET = { x: 0.37, y: 1.007, radius: 0.635 } as const;

/**
 * Earth maps, made from NASA imagery (public domain; credit NASA): Blue Marble colour with shaded
 * relief and sea-floor depth, and Earth at Night city lights, plus a land/water mask. Taken from the
 * example assets of the three-globe package (MIT) and resized for the web.
 */
export const EARTH_MAPS = {
  colorLarge: '/images/earth/earth-color-4096.webp',
  colorSmall: '/images/earth/earth-color-2048.webp',
  /** r = water, g = city lights (b is unused and empty) */
  data: '/images/earth/earth-data-2048.webp',
} as const;

/** How a floating sprite wanders around its resting place. */
export interface DriftSpec {
  /** Distance travelled, as a share of the stage width. */
  travel: number;
  /** Duration of one full loop. */
  seconds: number;
  /** Tumbles per loop (negative turns the other way). */
  turns: number;
}

export interface FloatSprite {
  src: string;
  /** Intrinsic size of the image file in px. */
  width: number;
  height: number;
  /** Resting position and width, as a percentage of the stage. */
  left: number;
  top: number;
  size: number;
  /** How strongly the sprite follows the pointer; larger values are "closer". */
  depth: number;
  drift: DriftSpec;
  /** Cropped on its right side, so it fades out towards that edge. */
  edge?: boolean;
}

/**
 * Sprites that drift in the stage, from back to front. The array index also seeds each sprite's
 * motion, so the order matters: reordering changes how the loops line up.
 */
export const FLOATS: readonly FloatSprite[] = [
  { src: '/images/station.webp', width: 280, height: 323, left: 80.4, top: 2.9, size: 19.6, depth: 0.35, drift: { travel: 0.008, seconds: 34, turns: 0 }, edge: true },
  { src: '/images/rock1.webp', width: 88, height: 88, left: 1, top: 11.3, size: 6.2, depth: 0.9, drift: { travel: 0.06, seconds: 17, turns: 1 } },
  { src: '/images/rock2.webp', width: 118, height: 110, left: 0.2, top: 54.9, size: 8.3, depth: 1.4, drift: { travel: 0.055, seconds: 21, turns: -1 } },
  { src: '/images/rock3.webp', width: 125, height: 126, left: 56.2, top: 67.6, size: 8.8, depth: 1.1, drift: { travel: 0.068, seconds: 24, turns: 1 } },
  { src: '/images/rock1.webp', width: 88, height: 88, left: 93.5, top: 46.5, size: 4.2, depth: 0.7, drift: { travel: 0.07, seconds: 15, turns: -1 } },
];
