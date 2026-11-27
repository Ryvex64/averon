import { createFullscreenProgram } from './gl';
import { HOLO_FRAGMENT } from './shaders/holo.frag';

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

/**
 * The holographic AI cube, drawn by its own shader onto `canvas`.
 * `fontFamily` is the CSS font-family list used for the "AI" letters.
 * Throws if WebGL or the shader is unavailable, so the caller can fall back to a CSS cube.
 */
export function createHoloCube(canvas: HTMLCanvasElement, stage: HTMLElement, fontFamily: string): HoloCube {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  if (!gl) throw new Error('WebGL is not available');

  // "AI" texture: red = crisp letters, green = soft glow around them
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = labelCanvas.height = 512;
  const g = labelCanvas.getContext('2d');
  if (!g) throw new Error('2D canvas is not available');

  const program = createFullscreenProgram(gl, HOLO_FRAGMENT, ['res', 'time', 'burst', 'rot', 'innerRot', 'label'] as const);
  const U = program.uniforms;

  const texture = gl.createTexture();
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

  const repaintLabel = () => {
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
      gl.uniform1f(U.time, t);
      gl.uniform1f(U.burst, burst);
      canvas.style.transform = `translateY(${Math.sin(t * 0.9) * stage.clientWidth * -0.008}px) scale(${1 + burst * 0.05})`;
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },

    dispose() {
      gl.deleteTexture(texture);
      program.dispose();
    },
  };
}
