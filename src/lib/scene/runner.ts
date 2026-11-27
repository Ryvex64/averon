/** A WebGL scene the runner can drive. */
export interface Scene {
  /** Matches the drawing buffer to the canvas's size and pixel ratio. The runner draws right after. */
  resize(): void;
  /** Draws one frame; `t` is seconds of animation time. */
  draw(t: number): void;
  /** Frees the scene's GPU resources (the context itself stays with the canvas). */
  dispose(): void;
}

export interface SceneOptions {
  canvas: HTMLCanvasElement;
  /**
   * The elements whose visibility decides when the scene is built and runs; the canvas by default.
   * A canvas fixed to the viewport always "intersects", so it watches the part of the page it shows
   * through instead.
   */
  watch?: readonly Element[];
  /**
   * `loop`: animate while visible, the tab is shown and motion is welcome.
   * `still`: draw only when something changes (size, pixel ratio, or the scene asks).
   */
  mode: 'loop' | 'still';
  /**
   * Builds the scene. Called once, when the canvas first comes within about a screen of the
   * viewport. `redraw` asks for a frame (e.g. once a texture has loaded). Throw or reject when WebGL
   * isn't available; the runner then calls `onFail`.
   */
  create(redraw: () => void): Scene | Promise<Scene>;
  /** The scene started drawing. */
  onReady?(): void;
  /** The scene can't run (no WebGL, a shader error, or a lost context). */
  onFail?(error: unknown): void;
}

/** How far outside the viewport a scene is already built, so it's ready before it scrolls in. */
const NEAR = '50% 0px';

/**
 * Runs a scene below the hero. It's built lazily, loops only while it can be seen, redraws on
 * resize and on pixel-ratio changes, and falls back on context loss. Returns a function that stops
 * everything.
 */
export function runScene({ canvas, watch = [canvas], mode, create, onReady, onFail }: SceneOptions): () => void {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let scene: Scene | null = null;
  let stopped = false;
  let visible = false;
  let building = false;
  let raf = 0;
  let running = false;
  let last: number | null = null;
  let t = 2;

  const drawOnce = () => {
    if (!scene || stopped) return;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      if (scene && !stopped) scene.draw(t);
      if (running) loop();
    });
  };

  function loop() {
    raf = requestAnimationFrame((now) => {
      if (!running || !scene) return;
      t += last === null ? 0.016 : Math.min((now - last) / 1000, 0.05);
      last = now;
      scene.draw(t);
      loop();
    });
  }

  function sync() {
    const should = mode === 'loop' && !!scene && visible && !calm.matches && !document.hidden && !stopped;
    if (should && !running) {
      running = true;
      last = null;
      cancelAnimationFrame(raf);
      loop();
    } else if (!should && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
  }

  const fail = (error: unknown) => {
    console.warn('Scene:', error);
    scene?.dispose();
    scene = null;
    running = false;
    cancelAnimationFrame(raf);
    onFail?.(error);
  };

  const resize = () => {
    if (!scene) return;
    scene.resize();
    // setting a canvas's size clears it, so draw again straight away
    scene.draw(t);
  };

  const build = async () => {
    building = true;
    try {
      const built = await create(drawOnce);
      if (stopped) return built.dispose();
      scene = built;
      resize();
      onReady?.();
      sync();
    } catch (error) {
      if (!stopped) fail(error);
    }
  };

  // Two observers: one builds the scene as it comes near, the other runs it while it's in view
  const near = new Set<Element>();
  const seen = new Set<Element>();
  const track = (set: Set<Element>, entries: IntersectionObserverEntry[]) => {
    for (const e of entries) {
      if (e.isIntersecting) set.add(e.target);
      else set.delete(e.target);
    }
  };
  const nearIO = new IntersectionObserver(
    (entries) => {
      track(near, entries);
      if (near.size && !scene && !building) void build();
    },
    { rootMargin: NEAR },
  );
  // An element that only touches the viewport's edge (e.g. the sections, just below a full-height
  // hero) counts as intersecting; shrinking the box by a pixel means only real overlap counts.
  const seenIO = new IntersectionObserver(
    (entries) => {
      track(seen, entries);
      visible = seen.size > 0;
      sync();
    },
    { rootMargin: '-1px 0px' },
  );
  for (const el of watch) {
    nearIO.observe(el);
    seenIO.observe(el);
  }

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  // ResizeObserver misses pixel-ratio changes (zoom, moving to another screen): watch for those too
  let ratio: MediaQueryList | null = null;
  const onRatio = () => {
    resize();
    watchRatio();
  };
  const watchRatio = () => {
    ratio?.removeEventListener('change', onRatio);
    ratio = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    ratio.addEventListener('change', onRatio);
  };
  watchRatio();

  const onLost = () => fail(new Error('WebGL context lost'));
  canvas.addEventListener('webglcontextlost', onLost);
  calm.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);

  return () => {
    stopped = true;
    running = false;
    cancelAnimationFrame(raf);
    nearIO.disconnect();
    seenIO.disconnect();
    ro.disconnect();
    ratio?.removeEventListener('change', onRatio);
    canvas.removeEventListener('webglcontextlost', onLost);
    calm.removeEventListener('change', sync);
    document.removeEventListener('visibilitychange', sync);
    // Free the scene but never lose the context: React may reuse this canvas (Strict Mode in dev).
    scene?.dispose();
    scene = null;
  };
}
