/** How much the About scene draws: `low` trims particle counts, mesh detail and pixel ratio. */
export type SceneQuality = 'high' | 'low';

/**
 * Whether this browser can create a WebGL 2 context (three.js needs it). The probe context is
 * released straight away, so it doesn't count against the page's limit on live contexts.
 */
export function canRunWebGL2(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/** A first guess from the device; the scene's performance monitor adjusts the pixel ratio from there. */
export function detectQuality(): SceneQuality {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const cores = nav.hardwareConcurrency || 4;
  const memory = nav.deviceMemory ?? 8;
  return coarse || cores <= 4 || memory <= 4 ? 'low' : 'high';
}
