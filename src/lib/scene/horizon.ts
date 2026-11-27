import { createFullscreenProgramAsync } from '../gl/program';
import { loadMap, placeholderTexture } from '../gl/texture';
import type { Scene } from './runner';
import { HORIZON_FRAGMENT } from './shaders/horizon.frag';

/** Land/water mask and city lights; the colour map isn't needed on the night side. */
const DATA_MAP = '/images/earth/earth-data-2048.webp';

/** Upper bound on rendered pixels. The scene only draws when something changes, so this can be generous. */
const MAX_PIXELS = 2_400_000;

/**
 * Where the top of the planet sits, in CSS pixels below the canvas's top edge. The haze reaches
 * about 300px beyond the limb, so this keeps it clear of the canvas edge. The CSS that places the
 * canvas (HorizonCanvas.module.css) relies on this value.
 */
export const HORIZON_APEX = 320;

/** The planet's radius for a canvas `width` CSS pixels wide: wide screens get a strongly curved horizon. */
const radiusFor = (width: number) => Math.max(0.86 * width, 760);

/**
 * The night-side Earth whose horizon spans the bottom of the page, drawn onto a transparent canvas.
 * Geometry comes from the canvas's own box, so it can't drift from the CSS that lays out the panel
 * above it. Throws or rejects if WebGL or the shader is unavailable.
 */
export async function createHorizon(canvas: HTMLCanvasElement, redraw: () => void): Promise<Scene> {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, stencil: false, premultipliedAlpha: true });
  if (!gl) throw new Error('WebGL is not available');
  const program = await createFullscreenProgramAsync(gl, HORIZON_FRAGMENT, ['res', 'scale', 'planet', 'earthData', 'earthMix'] as const);
  const U = program.uniforms;

  const data = placeholderTexture(gl, 0, [255, 0, 0]); // all water, no lights, until the map arrives
  gl.uniform1i(U.earthData, 0);
  gl.uniform1f(U.earthMix, 0);
  let disposed = false;
  loadMap(gl, data, 0, DATA_MAP, () => disposed)
    .then((loaded) => {
      if (!loaded) return;
      gl.uniform1f(U.earthMix, 1);
      redraw();
    })
    .catch(() => {
      // Keep the plain night side if the map can't be loaded.
    });

  return {
    resize() {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const k = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(MAX_PIXELS / Math.max(1, w * h)));
      const bw = Math.max(1, Math.round(w * k));
      const bh = Math.max(1, Math.round(h * k));
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      gl.viewport(0, 0, bw, bh);
      gl.uniform2f(U.res, w, bh / k);
      gl.uniform1f(U.scale, k);
      const radius = radiusFor(w);
      gl.uniform3f(U.planet, w / 2, HORIZON_APEX + radius, radius);
    },
    draw() {
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      disposed = true;
      gl.deleteTexture(data);
      program.dispose();
    },
  };
}
