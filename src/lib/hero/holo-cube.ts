import { createFullscreenProgram, createFullscreenProgramAsync, type FullscreenProgram } from '../gl/program';
import { HOLO_FRAGMENT, holoFragment } from './shaders/holo.frag';

/** 3x3 matrix, column-major, as WebGL expects. */
type Mat3 = [number, number, number, number, number, number, number, number, number];

const mul = (a: Mat3, b: Mat3): Mat3 => {
  const r = new Array<number>(9);
  for (let c = 0; c < 3; c++) {
    for (let w = 0; w < 3; w++) {
      r[c * 3 + w] = a[w] * b[c * 3] + a[3 + w] * b[c * 3 + 1] + a[6 + w] * b[c * 3 + 2];
    }
  }
  return r as Mat3;
};
const rx = (a: number): Mat3 => [1, 0, 0, 0, Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a)];
const ry = (a: number): Mat3 => [Math.cos(a), 0, -Math.sin(a), 0, 1, 0, Math.sin(a), 0, Math.cos(a)];
const rz = (a: number): Mat3 => [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1];

export interface HoloFrame {
  /** Seconds of animation time. */
  t: number;
  /** 1 right after a click, decaying towards 0. */
  burst: number;
  /** Smoothed pointer position over the hero, -0.5 to 0.5 on each axis. */
  px: number;
  py: number;
}

export interface HoloCube {
  /** Matches the drawing buffer to the canvas's on-screen size. */
  resize(): void;
  /** Redraws the "AI" texture; call again once the page font has loaded. */
  repaintLabel(): void;
  draw(frame: HoloFrame): void;
  dispose(): void;
}

const UNIFORMS = ['res', 'time', 'burst', 'rot', 'innerRot', 'label', 'land', 'globeRot'] as const;
type HoloProgram = FullscreenProgram<(typeof UNIFORMS)[number]>;

interface Variant {
  /** CSS font-family list for the "AI" letters; `null` for no label. */
  fontFamily: string | null;
  /** Bob up and down with the astronaut (the hero) or stay still (beside fixed orbit rings). */
  bob: boolean;
}

/**
 * The holographic AI cube, drawn by its own shader onto `canvas`.
 * `fontFamily` is the CSS font-family list used for the "AI" letters.
 * Throws if WebGL or the shader is unavailable, so the caller can fall back to a CSS cube.
 */
export function createHoloCube(canvas: HTMLCanvasElement, stage: HTMLElement, fontFamily: string): HoloCube {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  if (!gl) throw new Error('WebGL is not available');
  return setUp(gl, createFullscreenProgram(gl, HOLO_FRAGMENT, UNIFORMS), canvas, stage, { fontFamily, bob: true });
}

/**
 * The same cube with a holographic Earth inside instead of the label, for the About section.
 * `landMap` is an equirectangular map whose red channel is water. Compiles in the background where
 * the driver allows; `redraw` is called once the map is in. Rejects if WebGL or the shader is
 * unavailable.
 */
export async function createGlobeCube(canvas: HTMLCanvasElement, landMap: string, redraw: () => void): Promise<HoloCube> {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) throw new Error('WebGL is not available');
  const program = await createFullscreenProgramAsync(gl, holoFragment({ label: false, globe: true }), UNIFORMS);
  const cube = setUp(gl, program, canvas, canvas, { fontFamily: null, bob: false });
  let disposed = false;

  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([255, 0, 0])); // all water for now
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.uniform1i(program.uniforms.land, 0);

  // The globe is small, so a 1024 x 512 copy is plenty (about 3 MB with mipmaps, instead of 11).
  // An ImageBitmap ignores UNPACK_FLIP_Y, so the map's first row (the north) stays at the top.
  const image = new Image();
  image.decoding = 'async';
  image.src = landMap;
  image
    .decode()
    .then(() => createImageBitmap(image, { resizeWidth: 1024, resizeHeight: 512, resizeQuality: 'high', colorSpaceConversion: 'none' }))
    .then((bitmap) => {
      if (disposed || gl.isContextLost()) return bitmap.close();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, bitmap);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      bitmap.close();
      redraw();
    })
    .catch(() => {
      // Keep the grid-only globe if the map can't be loaded.
    });

  return {
    ...cube,
    dispose() {
      disposed = true;
      gl.deleteTexture(texture);
      cube.dispose();
    },
  };
}

function setUp(gl: WebGLRenderingContext, program: HoloProgram, canvas: HTMLCanvasElement, stage: HTMLElement, { fontFamily, bob }: Variant): HoloCube {
  const U = program.uniforms;

  // "AI" texture: red = crisp letters, green = soft glow around them
  let texture: WebGLTexture | null = null;
  let repaintLabel = () => {};
  if (fontFamily !== null) {
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = labelCanvas.height = 512;
    const g = labelCanvas.getContext('2d');
    if (!g) throw new Error('2D canvas is not available');

    texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    for (const [name, value] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    ]) {
      gl.texParameteri(gl.TEXTURE_2D, name, value);
    }
    gl.uniform1i(U.label, 0);

    repaintLabel = () => {
      g.globalCompositeOperation = 'source-over';
      g.shadowColor = 'transparent';
      g.fillStyle = '#000';
      g.fillRect(0, 0, 512, 512);
      g.font = `800 295px ${fontFamily}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.globalCompositeOperation = 'lighter';
      // draw the text off-canvas so only its blurred shadow lands in view
      g.shadowColor = '#00ff00';
      g.shadowOffsetX = 1024;
      for (const blur of [26, 60]) {
        g.shadowBlur = blur;
        g.fillStyle = '#0f0';
        g.fillText('AI', 256 - 1024, 270);
      }
      g.shadowColor = 'transparent';
      g.shadowOffsetX = 0;
      g.shadowBlur = 0;
      g.fillStyle = '#f00';
      g.fillText('AI', 256, 270);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, labelCanvas);
    };
    repaintLabel();
  }

  return {
    resize() {
      const size = Math.max(1, Math.min(900, Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 1.6))));
      if (canvas.width !== size || canvas.height !== size) canvas.width = canvas.height = size;
      gl.viewport(0, 0, size, size);
      gl.uniform2f(U.res, size, size);
    },

    repaintLabel,

    draw({ t, burst, px, py }) {
      const rot = mul(rz(0.15), mul(rx(-0.34 + Math.sin(t * 0.5) * 0.06 + py * 0.25), ry(-0.46 + Math.sin(t * 0.35) * 0.13 + px * 0.4)));
      gl.uniformMatrix3fv(U.rot, false, rot);
      gl.uniformMatrix3fv(U.innerRot, false, mul(ry(Math.sin(t * 0.6) * 0.07 + burst * 1.2), rx(Math.sin(t * 0.47) * 0.05)));
      gl.uniformMatrix3fv(U.globeRot, false, mul(rx(0.42), ry(-t * 0.22)));
      gl.uniform1f(U.time, t);
      gl.uniform1f(U.burst, burst);
      if (bob) {
        canvas.style.transform = `translateY(${Math.sin(t * 0.9) * stage.clientWidth * -0.008}px) scale(${1 + burst * 0.05})`;
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },

    dispose() {
      gl.deleteTexture(texture);
      program.dispose();
    },
  };
}
