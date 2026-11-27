import { createFullscreenProgram } from './gl';
import { SPACE_FRAGMENT } from './shaders/space.frag';

export interface SpaceFrame {
  /** Seconds of animation time. */
  t: number;
  /** Smoothed pointer position over the hero, -0.5 to 0.5 on each axis. */
  px: number;
  py: number;
}

export interface SpaceScene {
  /** Re-measures the hero and the stage and matches the drawing buffer to them. */
  resize(): void;
  draw(frame: SpaceFrame): void;
  dispose(): void;
}

/** Upper bound on rendered pixels, so large screens stay smooth. */
const MAX_PIXELS = 2_200_000;

/** The planet's radius as a share of the stage width (`R` in the shader). */
const PLANET_RADIUS = 0.635;

/**
 * Earth maps, made from NASA imagery (public domain; credit NASA): Blue Marble colour with shaded
 * relief and sea-floor depth, and Earth at Night city lights, plus a land/water mask. Taken from the
 * example assets of the three-globe package (MIT) and resized for the web.
 */
const EARTH_MAPS = {
  colorLarge: '/images/earth/earth-color-4096.webp',
  colorSmall: '/images/earth/earth-color-2048.webp',
  /** r = water, g = city lights, b = coastline */
  data: '/images/earth/earth-data-2048.webp',
};

/** Planet diameter, in device pixels, from which the 4096px colour map shows extra detail. */
const LARGE_PLANET_PX = 800;

/** How long the satellite maps take to fade in over the plain globe once they arrive. */
const EARTH_FADE_MS = 900;

/** A 1x1 stand-in texture, used until the real map has loaded. */
function placeholderTexture(gl: WebGLRenderingContext, unit: number, rgb: [number, number, number]): WebGLTexture {
  const texture = gl.createTexture();
  if (!texture) throw new Error('Could not create a texture');
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(rgb));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); // the maps wrap around in longitude
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

/**
 * The full-bleed space background (nebulae, stars, the Earth, orbit trails), drawn onto `canvas`,
 * which covers `hero`. The scene is laid out relative to `stage`, so it lines up with the HTML sprites.
 * The Earth's maps load in the background; `onEarthLoaded` is called once they are in, so a paused
 * scene can redraw. Throws if WebGL or the shader is unavailable, so the caller can fall back to CSS.
 */
export function createSpaceScene(
  canvas: HTMLCanvasElement,
  hero: HTMLElement,
  stage: HTMLElement,
  onEarthLoaded: () => void,
): SpaceScene {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) throw new Error('WebGL is not available');

  const program = createFullscreenProgram(
    gl,
    SPACE_FRAGMENT,
    ['res', 'scale', 'stage', 'pointer', 'time', 'side', 'earthColor', 'earthData', 'earthMix'] as const,
  );
  const U = program.uniforms;

  // The Earth: a plain blue globe until its maps arrive, then they fade in
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic');
  const colorMap = placeholderTexture(gl, 0, [3, 14, 40]);
  const dataMap = placeholderTexture(gl, 1, [255, 0, 0]); // all water, no lights
  gl.uniform1i(U.earthColor, 0);
  gl.uniform1i(U.earthData, 1);
  let disposed = false;
  let waiting = 2;
  let shownAt: number | null = null;
  let colorRequested = false;

  const load = (texture: WebGLTexture, unit: number, url: string) => {
    const image = new Image();
    image.decoding = 'async';
    image.src = url;
    image
      .decode()
      .then(() => {
        if (disposed || gl.isContextLost()) return;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); // the data map must keep its exact values
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        if (anisotropy) {
          const max = gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number;
          gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max));
        }
        if (--waiting === 0) {
          shownAt = performance.now();
          onEarthLoaded();
        }
      })
      .catch(() => {
        // Keep the plain globe if a map can't be loaded.
      });
  };
  load(dataMap, 1, EARTH_MAPS.data);

  return {
    resize() {
      const hr = hero.getBoundingClientRect();
      const sr = stage.getBoundingClientRect();
      // cap the pixel count so large screens stay smooth
      const k = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(MAX_PIXELS / (hr.width * hr.height)));
      const width = Math.round(hr.width * k);
      const height = Math.round(hr.height * k);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.uniform2f(U.res, hr.width, height / k);
      gl.uniform1f(U.scale, k);
      gl.uniform4f(U.stage, sr.left - hr.left, sr.top - hr.top, sr.width, sr.height);
      // side by side (wide screens) or stacked (phones): decides where the shader calms the area behind the text
      gl.uniform1f(U.side, sr.left - hr.left > hr.width * 0.25 ? 1 : 0);

      // Pick the colour map once the planet's size on screen is known
      if (!colorRequested && sr.width > 0) {
        colorRequested = true;
        const planetPx = 2 * PLANET_RADIUS * sr.width * k;
        const large = planetPx >= LARGE_PLANET_PX && (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number) >= 4096;
        load(colorMap, 0, large ? EARTH_MAPS.colorLarge : EARTH_MAPS.colorSmall);
      }
    },

    draw({ t, px, py }) {
      const shown = shownAt === null ? 0 : calm ? 1 : Math.min(1, (performance.now() - shownAt) / EARTH_FADE_MS);
      gl.uniform1f(U.earthMix, shown * shown * (3 - 2 * shown));
      gl.uniform1f(U.time, t);
      gl.uniform2f(U.pointer, px, py);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },

    dispose() {
      disposed = true;
      gl.deleteTexture(colorMap);
      gl.deleteTexture(dataMap);
      program.dispose();
    },
  };
}
