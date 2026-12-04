import { EARTH_MAPS } from '@/lib/hero/config';
import { STAGE, STAGES, TASK, TEXTURE, TRACKER_GLOBAL, type LoadingPlan, type PlannedTask } from './plan';

/** What a step weighs: as much as a small image. Steps are the parts with no byte size (see ./plan.ts). */
const STEP = 16 * 1024;

/** The file behind the nebula the page sky shows behind the hero (SkyCanvas imports it). */
const HERO_NEBULA = 'src/assets/space/nebula-hero.webp';

/**
 * The loading screen's plan for the home page, built on the server when the page is prerendered.
 * Image sizes come from the build (next.config.ts), so every download can be weighed by its size
 * before it starts.
 */
export function buildLoadingPlan(): LoadingPlan {
  const sizes = JSON.parse(process.env.LOADING_IMAGE_SIZES || '{}') as Record<string, number>;
  const size = (key: string) => sizes[key] || STEP;

  const tasks: PlannedTask[] = [
    { id: TASK.app, stage: STAGE.assets, weight: STEP, critical: true },
    { id: TASK.fonts, stage: STAGE.assets, weight: STEP },
    { id: TEXTURE.earthData.download, stage: STAGE.scene, weight: size(EARTH_MAPS.data) },
    // The hero picks one of two colour maps for the size of the screen (see space-scene.ts). Plan
    // for the larger: the download corrects the weight once it knows, so the bar can only jump ahead.
    {
      id: TEXTURE.earthColor.download,
      stage: STAGE.scene,
      weight: Math.max(size(EARTH_MAPS.colorLarge), size(EARTH_MAPS.colorSmall)),
    },
    { id: TEXTURE.nebula.download, stage: STAGE.scene, weight: size(HERO_NEBULA) },
    { id: TASK.heroGpu, stage: STAGE.prepare, weight: STEP },
    { id: TASK.skyGpu, stage: STAGE.prepare, weight: STEP },
    ...Object.values(TEXTURE).map((texture) => ({ id: texture.upload, stage: STAGE.prepare, weight: STEP })),
    { id: TASK.frame, stage: STAGE.finish, weight: STEP },
  ];

  return {
    global: TRACKER_GLOBAL,
    stages: STAGES,
    tasks,
    app: TASK.app,
    frame: TASK.frame,
    fonts: TASK.fonts,
    step: STEP,
    // the hero's header logo, astronaut and floating sprites
    images: '#hero img',
    // only the public files: those are what the first screen's <img> elements point at
    sizes: Object.fromEntries(Object.entries(sizes).filter(([key]) => key.startsWith('/'))),
    minShow: 800,
    hold: 450,
    stall: 12_000,
    debug: process.env.NODE_ENV !== 'production',
  };
}
