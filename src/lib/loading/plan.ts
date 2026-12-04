/**
 * The loading screen's plan: the stages it shows, the tasks the page reports to it, and what each
 * task weighs. Shared by the loading screen (which installs the tracker while the HTML is still being
 * parsed, see ./screen.ts) and by the code that does the loading (which reports through ./client.ts).
 *
 * The percentage is the share of the planned work that is done. Downloads weigh their size in bytes
 * and move as the bytes arrive; everything else (a script or style file, the web font, hydration, a
 * shader compile, a texture upload, the first finished frame) weighs one STEP and counts when it
 * settles. The whole plan is known before anything is shown, so the bar only ever moves forward.
 */

/** The stages under the progress bar, in order. */
export const STAGES = ['Initializing Assets', 'Loading 3D Scene', 'Preparing Experience', 'Almost There'] as const;

/**
 * Which stage a task belongs to. A stage shows as complete once all of its tasks, and all of every
 * earlier stage's, have settled.
 */
export const STAGE = {
  /** The page's code, styles, web font and first-screen images. */
  assets: 0,
  /** The 3D scene's textures, downloading. */
  scene: 1,
  /** Shader programs compiled and textures decoded onto the GPU. */
  prepare: 2,
  /** A frame drawn with all of the above in place. */
  finish: 3,
} as const;

/** Tasks reported by name. The screen also adds the page's own files and images, found in the document. */
export const TASK = {
  /** React has hydrated the page, so all of its code is in and running. */
  app: 'app',
  /** The web font has loaded. Reported by the screen itself. */
  fonts: 'fonts',
  /** The hero's WebGL programs (the Earth scene and the AI cube) are compiled, or can't be. */
  heroGpu: 'hero:gpu',
  /** The page sky's WebGL program is compiled, or can't be. */
  skyGpu: 'sky:gpu',
  /** A frame has been drawn after everything else settled. Reported by the screen itself. */
  frame: 'frame',
} as const;

/** A first-screen texture: its download (counted in bytes as they arrive), then its decode and upload to the GPU. */
export interface TextureTask {
  download: string;
  upload: string;
}

export const TEXTURE = {
  /** The hero Earth's land/water mask and city lights. */
  earthData: { download: 'earth-data', upload: 'earth-data:gpu' },
  /** The hero Earth's colour map (one of two sizes, picked for the screen). */
  earthColor: { download: 'earth-color', upload: 'earth-color:gpu' },
  /** The Webb nebula the page sky shows behind the hero. */
  nebula: { download: 'nebula', upload: 'nebula:gpu' },
} as const satisfies Record<string, TextureTask>;

/** Where the screen publishes its tracker on `window`, for the page's own code to report to. */
export const TRACKER_GLOBAL = '__averonLoading';

export interface PlannedTask {
  id: string;
  /** Index into STAGES. */
  stage: number;
  /** Size in bytes for a download, one step otherwise. */
  weight: number;
  /** The site can't work without it (its code), so a failure stops the screen and offers a way on. */
  critical?: boolean;
}

/** Everything the screen's inline script needs, serialised into the page. */
export interface LoadingPlan {
  /** The global the tracker is published as. */
  global: string;
  /** STAGES, for the progress bar's accessible text. */
  stages: readonly string[];
  /** Tasks known before anything loads. */
  tasks: PlannedTask[];
  /** The id of the hydration task: once it settles, every script the page started with has run. */
  app: string;
  /** The id of the frame task, which the screen settles itself once everything else has. */
  frame: string;
  /** The id of the fonts task, which the screen settles itself. */
  fonts: string;
  /** What one step weighs, in bytes. */
  step: number;
  /** The first screen's images (a CSS selector). Each distinct image counts once, by its size. */
  images: string;
  /** Sizes in bytes of the site's own image files by URL path, to weigh images found in the page. */
  sizes: Record<string, number>;
  /** Shortest time the screen is shown, counted from the start of the navigation, ms. */
  minShow: number;
  /** How long 100% stays on screen before the screen leaves, ms. */
  hold: number;
  /** With no progress at all for this long, the screen offers to continue anyway, ms. */
  stall: number;
  /** Development build: log a summary of every task once loading is done. */
  debug: boolean;
}
