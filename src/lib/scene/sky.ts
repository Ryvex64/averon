import { createFullscreenProgramAsync } from '../gl/program';
import { PLANET } from '../hero/config';
import { afterLoadingScreen, fetchTextureImage, loadingTracker } from '../loading/client';
import { TASK, TEXTURE } from '../loading/plan';
import type { Scene } from './runner';
import { SKY_FRAGMENT } from './shaders/sky.frag';

/** Upper bound on rendered pixels, as for the hero's own canvas. */
const MAX_PIXELS = 2_200_000;

/** How fast the sky drifts as the page scrolls: a quarter of the scroll, so it feels far away. */
const DRIFT = 0.25;

/** The nebula photos, in the order the shader numbers them. */
export interface SkyImages {
  hero: string;
  cliffs: string;
  ridge: string;
}
const ASPECT = [1100 / 643, 1100 / 321, 760 / 517];

/**
 * Where each nebula sits: beside which element, how large and how strong. `place` gives its size
 * and its position relative to that element at the moment the element is featured (centred in the
 * window, or at the top of the page for the hero); from there it drifts with the sky.
 */
interface Placement {
  image: 0 | 1 | 2;
  selector: string;
  atTop?: boolean;
  strength: number;
  mirrored?: boolean;
  place(anchor: DOMRect, windowWidth: number): { x: number; y: number; width: number };
}

/** Section nebulae are sized for a 1440px window, smaller on narrow ones. */
const fit = (vw: number) => Math.min(1.15, Math.max(0.55, vw / 1440));

const PLACEMENTS: readonly Placement[] = [
  // behind the hero's stage, where its painted clouds used to be
  {
    image: 0,
    selector: '#hero [role="img"]',
    atTop: true,
    strength: 0.85,
    place: (r) => {
      const width = r.width * 1.8;
      return { x: r.left + r.width * 0.55 - width / 2, y: r.width * 0.22 - width / ASPECT[0] / 2, width };
    },
  },
  {
    image: 1,
    selector: '#about',
    strength: 0.55,
    place: (r, vw) => {
      const width = 980 * fit(vw);
      return { x: vw - width + 160 * fit(vw), y: 40, width };
    },
  },
  {
    image: 2,
    selector: '#skills',
    strength: 0.45,
    place: (r, vw) => {
      const width = 760 * fit(vw);
      return { x: vw - width + 120 * fit(vw), y: r.height / 2 - width / ASPECT[2] / 2, width };
    },
  },
  {
    image: 1,
    selector: '#experience',
    strength: 0.4,
    mirrored: true,
    place: (r, vw) => {
      const width = 900 * fit(vw);
      return { x: vw - width + 200 * fit(vw), y: r.height * 0.1, width };
    },
  },
];

/**
 * The page's one sky, on a canvas fixed to the window behind everything: stars and nebulae that drift
 * slowly as the page scrolls and shift a little with the pointer, as the hero's always did.
 * `redraw` asks for a frame (used on scroll, so the sky follows even when it isn't animating).
 * Rejects if WebGL or the shader is unavailable (the page's static star tiles then show instead).
 */
export async function createSky(canvas: HTMLCanvasElement, redraw: () => void, images: SkyImages): Promise<Scene> {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false });
  if (!gl) throw new Error('WebGL is not available');
  const program = await createFullscreenProgramAsync(gl, SKY_FRAGMENT, [
    'res', 'scale', 'drift', 'time', 'pointer', 'planet', 'nebRect', 'nebInfo', 'nebHero', 'nebCliffs', 'nebRidge',
  ] as const);
  const U = program.uniforms;
  const tracker = loadingTracker();
  tracker.done(TASK.skyGpu);

  // The three photos: transparent until loaded
  const loaded = [false, false, false];
  let disposed = false;
  const textures = [0, 1, 2].map((unit) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
    for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.LINEAR);
    return texture;
  });
  /** Puts a decoded photo on its texture. False if the sky is gone or its context lost. */
  const upload = (unit: number, image: HTMLImageElement) => {
    if (disposed || gl.isContextLost()) return false;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); // hue and strength are kept apart
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    loaded[unit] = true;
    redraw();
    return true;
  };
  // The nebula behind the hero is part of the first screen, so the loading screen waits for it.
  fetchTextureImage(images.hero, TEXTURE.nebula)
    .then((image) => {
      if (upload(0, image)) tracker.done(TEXTURE.nebula.upload);
      else if (gl.isContextLost()) tracker.skip(TEXTURE.nebula.upload, 'WebGL context lost');
    })
    .catch(() => {
      // That nebula just stays away.
    });
  // The other two belong to sections further down: they wait until the loading screen is gone.
  void afterLoadingScreen().then(() => {
    [images.cliffs, images.ridge].forEach((url, i) => {
      if (disposed) return;
      const image = new Image();
      image.decoding = 'async';
      image.src = url;
      image
        .decode()
        .then(() => upload(i + 1, image))
        .catch(() => {
          // That nebula just stays away.
        });
    });
  });
  gl.uniform1i(U.nebHero, 0);
  gl.uniform1i(U.nebCliffs, 1);
  gl.uniform1i(U.nebRidge, 2);

  // The pointer shifts the stars a little, eased like the hero's
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointer = (e: PointerEvent) => {
    pointer.tx = e.clientX / window.innerWidth - 0.5;
    pointer.ty = e.clientY / window.innerHeight - 0.5;
  };
  const onLeave = () => {
    pointer.tx = pointer.ty = 0;
  };
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  window.addEventListener('scroll', redraw, { passive: true });

  const rects = new Float32Array(16);
  const info = new Float32Array(16);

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
    },

    draw(t) {
      const vw = canvas.clientWidth;
      const vh = canvas.clientHeight;
      const scrollY = window.scrollY;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;
      gl.uniform1f(U.time, t);
      gl.uniform1f(U.drift, scrollY * DRIFT);
      gl.uniform2f(U.pointer, pointer.x, pointer.y);

      // the hero's Earth, so the sky behind it can stay dark where it fades out
      const stage = document.querySelector('#hero [role="img"]');
      const hero = document.getElementById('hero');
      if (stage && hero) {
        const s = stage.getBoundingClientRect();
        gl.uniform4f(U.planet, s.left + PLANET.x * s.width, s.top + PLANET.y * s.width, PLANET.radius * s.width, hero.getBoundingClientRect().bottom);
      } else {
        gl.uniform4f(U.planet, -1e5, -1e5, 0, -1e5);
      }

      // each nebula: where it was placed when its element was featured, plus the sky's drift since
      PLACEMENTS.forEach((pl, i) => {
        const el = document.querySelector(pl.selector);
        info[i * 4 + 1] = 0;
        if (!el || !loaded[pl.image]) return;
        const r = el.getBoundingClientRect();
        const featured = pl.atTop ? 0 : Math.min(maxScroll, Math.max(0, r.top + scrollY + r.height / 2 - vh / 2));
        const { x, y, width } = pl.place(r, vw);
        rects.set([x, r.top + y + (1 - DRIFT) * (scrollY - featured), width, width / ASPECT[pl.image]], i * 4);
        info.set([pl.image, pl.strength, pl.mirrored ? 1 : 0, 0], i * 4);
      });
      gl.uniform4fv(U.nebRect, rects);
      gl.uniform4fv(U.nebInfo, info);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },

    dispose() {
      disposed = true;
      window.removeEventListener('pointermove', onPointer);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', redraw);
      textures.forEach((texture) => gl.deleteTexture(texture));
      program.dispose();
    },
  };
}
