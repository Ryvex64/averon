import type { FloatSprite } from './config';

/** Keyframes per loop. */
const STEPS = 96;

/**
 * Weightless drift for the floating sprites. Runs as browser animations, so it stays smooth even
 * if the WebGL scene is slow. `els[i]` is animated according to `sprites[i]`.
 * Returns a function that stops the animations.
 */
export function startDrift(
  els: readonly HTMLElement[],
  sprites: readonly FloatSprite[],
  reducedMotion: boolean,
): () => void {
  const ease = reducedMotion ? 0.6 : 1; // smaller and slower for reduced-motion settings
  els.forEach((el, i) => {
    if (typeof el.animate !== 'function') return;
    el.getAnimations().forEach((anim) => anim.cancel());
    const { drift: m, size, edge: station = false } = sprites[i];
    const reach = (m.travel / (size / 100)) * 100 * ease; // % of the object's own width
    const frames: Keyframe[] = [];
    for (let k = 0; k <= STEPS; k++) {
      const a = (k / STEPS) * Math.PI * 2;
      // whole-number harmonics close the loop without a jump
      const x = (Math.sin(a + i * 1.9) * 0.75 + Math.sin(a * 3 + i) * 0.25) * reach;
      const y = (Math.sin(a * 2 + i * 3.1) * 0.45 + Math.cos(a + i) * 0.7) * reach;
      const near = station ? 1 : 1 + Math.sin(a + i * 4.7) * 0.18 * ease;
      const turn = station ? Math.sin(a + i) * 3 : ((m.turns * k) / STEPS) * 360;
      const lean = station ? 0 : 32 * ease;
      frames.push({
        transform: `translate(${x}%, ${y}%) perspective(500px) rotateX(${Math.sin(a * 2 + i) * lean}deg) rotateY(${Math.cos(a + i * 2) * lean}deg) rotate(${turn}deg) scale(${near})`,
      });
    }
    el.animate(frames, { duration: (m.seconds * 1000) / ease, iterations: Infinity, delay: -i * 3700 });
  });
  return () => els.forEach((el) => el.getAnimations().forEach((anim) => anim.cancel()));
}
