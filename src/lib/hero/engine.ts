import { loadingTracker } from '../loading/client';
import { TASK, TEXTURE } from '../loading/plan';
import { FLOATS } from './config';
import { startDrift } from './drift';
import { createHoloCube, type HoloCube } from './holo-cube';
import { createSpaceScene, type SpaceScene } from './space-scene';

export interface HeroElements {
  /** The hero section; pointer movement anywhere over it steers the scene. */
  hero: HTMLElement;
  /** The box the scene is laid out in; pressing on it makes the cube flare. */
  stage: HTMLElement;
  spaceCanvas: HTMLCanvasElement;
  holoCanvas: HTMLCanvasElement;
  astro: HTMLElement;
  spark: HTMLElement;
  /** One element per entry in FLOATS, in the same order. */
  floats: readonly HTMLElement[];
}

/**
 * Runs everything that moves in the hero: the two WebGL scenes, the drift of the floating sprites
 * and the pointer effects, all from one render loop. The loop pauses while the hero is off-screen
 * or the tab is hidden, and stays paused (one still frame) when reduced motion is requested.
 *
 * Sets `data-ready` on `hero` after the first frame so CSS can fade the scene in, `data-maps` once
 * the Earth's maps are drawn, and `data-no3d`
 * on `hero` / `data-nocube` on `stage` when a scene cannot run, so CSS can show its stand-in.
 * Returns a function that stops everything and frees the GPU resources.
 */
export function startHeroEngine({ hero, stage, spaceCanvas, holoCanvas, astro, spark, floats }: HeroElements): () => void {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let disposed = false;

  // Each scene starts on its own; one that cannot run is replaced by its CSS stand-in.
  delete hero.dataset.no3d;
  delete stage.dataset.nocube;

  let space: SpaceScene | null = null;
  try {
    // Redraw once the Earth's maps are in (matters when the loop is paused, e.g. reduced motion).
    // `data-maps` marks that moment, so screenshots can wait for the finished planet.
    space = createSpaceScene(spaceCanvas, hero, stage, () => {
      if (disposed) return;
      render();
      hero.dataset.maps = '';
    });
  } catch (error) {
    console.warn('Space scene:', error);
    hero.dataset.no3d = '';
  }

  // The cube's "AI" is painted with the page font, whatever name next/font gave it.
  const fontFamily = getComputedStyle(stage).fontFamily;
  let cube: HoloCube | null = null;
  try {
    cube = createHoloCube(holoCanvas, stage, fontFamily);
  } catch (error) {
    console.warn('AI cube:', error);
    stage.dataset.nocube = '';
  }

  // Tell the loading screen the programs are compiled (or can't be). Without the Earth scene its
  // maps will never load: the CSS stand-in shows instead, so the screen needn't wait for them.
  const tracker = loadingTracker();
  if (space || cube) tracker.done(TASK.heroGpu);
  else tracker.skip(TASK.heroGpu, 'no WebGL');
  if (!space) {
    for (const map of [TEXTURE.earthData, TEXTURE.earthColor]) {
      tracker.skip(map.download, 'no WebGL');
      tracker.skip(map.upload, 'no WebGL');
    }
  }

  const onSpaceLost = () => {
    space = null;
    hero.dataset.no3d = '';
  };
  const onCubeLost = () => {
    cube = null;
    stage.dataset.nocube = '';
  };
  spaceCanvas.addEventListener('webglcontextlost', onSpaceLost);
  holoCanvas.addEventListener('webglcontextlost', onCubeLost);

  let t = 2;
  let burst = 0;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

  function render() {
    const { x: px, y: py } = pointer;
    const bob = Math.sin(t * 0.9) * stage.clientWidth * 0.008;
    const move = `translate(${px * -10}px, ${-bob + py * -8}px)`;
    astro.style.transform = move;
    spark.style.transform = `${move} scale(${1 + Math.sin(t * 4) * 0.12 + burst * 1.6})`;
    floats.forEach((el, i) => {
      // pointer parallax, layered on top of the drift
      const { depth } = FLOATS[i];
      el.style.translate = `${px * -34 * depth}px ${py * -24 * depth}px`;
    });
    space?.draw({ t, px, py });
    cube?.draw({ t, burst, px, py });
  }

  let running = false;
  let visible = true;
  let last: number | null = null;
  let raf = 0;

  function frame(now: number) {
    if (!running) return;
    const dt = last === null ? 0.016 : Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    burst *= Math.pow(0.04, dt);
    render();
    raf = requestAnimationFrame(frame);
  }

  /** Runs the loop only while the hero can be seen and motion is welcome. */
  function sync() {
    const should = !calm.matches && visible && !document.hidden;
    if (should && !running) {
      running = true;
      last = null;
      raf = requestAnimationFrame(frame);
    } else if (!should && running) {
      // Cancel the queued frame as well, so a quick pause and resume can't leave two loops running.
      running = false;
      cancelAnimationFrame(raf);
    }
  }

  function resize() {
    space?.resize();
    cube?.resize();
    render();
  }

  const onPointerMove = (e: PointerEvent) => {
    const r = hero.getBoundingClientRect();
    pointer.tx = (e.clientX - r.left) / r.width - 0.5;
    pointer.ty = (e.clientY - r.top) / r.height - 0.5;
  };
  const onPointerLeave = () => {
    pointer.tx = pointer.ty = 0;
  };
  // Pressing on the stage makes the cube flare. Not with reduced motion: the loop that fades the
  // flare out is paused then, so it would stay stuck on screen.
  const onPointerDown = () => {
    if (!calm.matches) burst = 1;
  };

  let stopDrift = startDrift(floats, FLOATS, calm.matches);
  const onCalmChange = () => {
    stopDrift();
    stopDrift = startDrift(floats, FLOATS, calm.matches);
    sync();
  };

  hero.addEventListener('pointermove', onPointerMove);
  hero.addEventListener('pointerleave', onPointerLeave);
  stage.addEventListener('pointerdown', onPointerDown);
  calm.addEventListener('change', onCalmChange);
  document.addEventListener('visibilitychange', sync);

  const io =
    'IntersectionObserver' in window
      ? new IntersectionObserver((entries) => {
          visible = entries[entries.length - 1].isIntersecting;
          sync();
        })
      : null;
  io?.observe(hero);

  // The space shader is laid out around the stage, so it must hear about anything that moves the
  // stage, not only about resizes of the stage itself: e.g. the web font swapping in changes the
  // header's height and shifts the stage without resizing it. So watch the stage's neighbours too.
  const ro = new ResizeObserver(resize);
  for (const el of [hero, stage, holoCanvas, ...Array.from(hero.children), ...Array.from(stage.parentElement?.children ?? [])]) {
    ro.observe(el);
  }

  resize(); // first frame, and the only one while motion is reduced
  sync();
  hero.dataset.ready = '';

  // Repaint the cube's label once the real font is in.
  document.fonts
    .load(`800 295px ${fontFamily}`)
    .catch(() => {})
    .then(() => {
      if (disposed) return;
      cube?.repaintLabel();
      render();
    });

  return () => {
    disposed = true;
    running = false;
    cancelAnimationFrame(raf);
    ro.disconnect();
    io?.disconnect();
    hero.removeEventListener('pointermove', onPointerMove);
    hero.removeEventListener('pointerleave', onPointerLeave);
    stage.removeEventListener('pointerdown', onPointerDown);
    calm.removeEventListener('change', onCalmChange);
    document.removeEventListener('visibilitychange', sync);
    spaceCanvas.removeEventListener('webglcontextlost', onSpaceLost);
    holoCanvas.removeEventListener('webglcontextlost', onCubeLost);
    stopDrift();
    space?.dispose();
    cube?.dispose();
  };
}
