import type { PanelKind } from './config';

/**
 * The floating screens' artwork, drawn once with Canvas 2D into one atlas texture: glass panels
 * with lit neon borders showing dashboards (analytics, an AI gauge, charts, a radar, a world
 * map, a neural net, code and a stats tile).
 */

export const ATLAS_SIZE = { width: 2048, height: 1024 } as const;

/** Room around each panel's art inside its cell, so glows aren't clipped. */
export const PAD = 20;

export const CELLS: Record<PanelKind, { x: number; y: number; w: number; h: number }> = {
  analytics: { x: 0, y: 0, w: 640, h: 400 },
  gauge: { x: 640, y: 0, w: 448, h: 448 },
  bars: { x: 1088, y: 0, w: 560, h: 380 },
  radar: { x: 1648, y: 0, w: 400, h: 400 },
  map: { x: 0, y: 448, w: 640, h: 400 },
  neural: { x: 640, y: 448, w: 448, h: 448 },
  code: { x: 1088, y: 448, w: 560, h: 380 },
  stats: { x: 1648, y: 448, w: 400, h: 260 },
};

/** A cell's rectangle in UV space (origin bottom left, as the texture is flipped on upload). */
export function cellUv(kind: PanelKind): [number, number, number, number] {
  const { x, y, w, h } = CELLS[kind];
  const { width: W, height: H } = ATLAS_SIZE;
  return [x / W, 1 - (y + h) / H, w / W, h / H];
}

/** A water/land sampler: `land(u, v)` is true over land (u, v in 0..1, v = 0 at the north). */
export type LandMask = (u: number, v: number) => boolean;

type G = CanvasRenderingContext2D;

const C = {
  cyan: '#33d3fb',
  sky: '#64b3fa',
  peri: '#8f99f9',
  violet: '#b167f9',
  magenta: '#e040f8',
  ice: '#d8f6ff',
  label: 'rgba(190, 215, 255, 0.82)',
  muted: 'rgba(150, 175, 240, 0.55)',
  track: 'rgba(60, 90, 200, 0.45)',
};

function rounded(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

function setFont(g: G, weight: number, size: number, family: string, spacing = 0) {
  g.font = `${weight} ${size}px ${family}`;
  if ('letterSpacing' in g) (g as G & { letterSpacing: string }).letterSpacing = `${spacing}px`;
}

/** Deterministic pseudo-random numbers, so the art is the same on every load. */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * HUD corner marks. The glass itself (body, lit edges, reflections) is the panel's own 3D slab;
 * this art floats just in front of it.
 */
function frame(g: G, w: number, h: number) {
  // bright corner marks
  g.strokeStyle = C.ice;
  g.lineWidth = 3;
  g.lineCap = 'round';
  const k = 22;
  g.beginPath();
  g.moveTo(8, 8 + k);
  g.lineTo(8, 8);
  g.lineTo(8 + k, 8);
  g.moveTo(w - 8 - k, h - 8);
  g.lineTo(w - 8, h - 8);
  g.lineTo(w - 8, h - 8 - k);
  g.stroke();
}

/** Small caps label with a status dot. */
function header(g: G, font: string, text: string, x: number, y: number, dot = C.cyan) {
  g.fillStyle = dot;
  g.shadowColor = dot;
  g.shadowBlur = 10;
  g.beginPath();
  g.arc(x + 6, y - 7, 6, 0, Math.PI * 2);
  g.fill();
  g.shadowBlur = 0;
  setFont(g, 700, 22, font, 2.5);
  g.fillStyle = C.label;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  g.fillText(text, x + 22, y);
}

function glowLine(g: G, color: string, blur: number, width: number) {
  g.strokeStyle = color;
  g.shadowColor = color;
  g.shadowBlur = blur;
  g.lineWidth = width;
  g.stroke();
  g.shadowBlur = 0;
}

function analytics(g: G, w: number, h: number, font: string) {
  header(g, font, 'ANALYTICS', 26, 48);
  setFont(g, 800, 40, font);
  g.textAlign = 'right';
  g.fillStyle = C.cyan;
  g.fillText('+28.4%', w - 28, 54);
  setFont(g, 500, 18, font, 0.5);
  g.fillStyle = C.muted;
  g.fillText('weekly active users', w - 28, 82);

  const x0 = 30;
  const x1 = w - 30;
  const y0 = 110;
  const y1 = h - 34;
  g.strokeStyle = 'rgba(120, 160, 255, 0.18)';
  g.lineWidth = 1.5;
  g.setLineDash([6, 8]);
  for (let i = 0; i < 4; i++) {
    const y = y0 + ((y1 - y0) * i) / 3;
    g.beginPath();
    g.moveTo(x0, y);
    g.lineTo(x1, y);
    g.stroke();
  }
  g.setLineDash([]);

  const values = [0.22, 0.34, 0.28, 0.46, 0.4, 0.58, 0.52, 0.7, 0.64, 0.86, 0.8];
  const pts = values.map((v, i) => [x0 + ((x1 - x0) * i) / (values.length - 1), y1 - v * (y1 - y0)] as const);
  const path = () => {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const [px, py] = pts[i - 1];
      const [cx, cy] = pts[i];
      const mx = (px + cx) / 2;
      g.bezierCurveTo(mx, py, mx, cy, cx, cy);
    }
  };
  path();
  g.lineTo(x1, y1);
  g.lineTo(x0, y1);
  g.closePath();
  const fill = g.createLinearGradient(0, y0, 0, y1);
  fill.addColorStop(0, 'rgba(51, 211, 251, 0.38)');
  fill.addColorStop(1, 'rgba(51, 211, 251, 0)');
  g.fillStyle = fill;
  g.fill();
  path();
  const stroke = g.createLinearGradient(x0, 0, x1, 0);
  stroke.addColorStop(0, C.cyan);
  stroke.addColorStop(1, C.violet);
  g.strokeStyle = stroke;
  g.shadowColor = C.cyan;
  g.shadowBlur = 12;
  g.lineWidth = 4;
  g.stroke();
  g.shadowBlur = 0;

  const [hx, hy] = pts[9];
  g.strokeStyle = 'rgba(216, 246, 255, 0.4)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(hx, hy);
  g.lineTo(hx, y1);
  g.stroke();
  g.fillStyle = C.ice;
  g.shadowColor = C.cyan;
  g.shadowBlur = 16;
  g.beginPath();
  g.arc(hx, hy, 8, 0, Math.PI * 2);
  g.fill();
  g.shadowBlur = 0;
}

function gauge(g: G, w: number, h: number, font: string) {
  const cx = w / 2;
  const cy = h / 2 + 16;
  const R = Math.min(w, h) * 0.32;
  header(g, font, 'AI CORE', 26, 48, C.violet);

  // ticks
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const long = i % 5 === 0;
    g.strokeStyle = long ? 'rgba(160, 200, 255, 0.6)' : 'rgba(120, 150, 255, 0.28)';
    g.lineWidth = long ? 3 : 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * (R + 22), cy + Math.sin(a) * (R + 22));
    g.lineTo(cx + Math.cos(a) * (R + (long ? 36 : 30)), cy + Math.sin(a) * (R + (long ? 36 : 30)));
    g.stroke();
  }

  g.lineCap = 'round';
  g.beginPath();
  g.arc(cx, cy, R, 0, Math.PI * 2);
  g.strokeStyle = C.track;
  g.lineWidth = 16;
  g.stroke();

  const start = -Math.PI / 2;
  const end = start + Math.PI * 2 * 0.87;
  const arc = g.createConicGradient(start, cx, cy);
  arc.addColorStop(0, C.cyan);
  arc.addColorStop(0.5, C.peri);
  arc.addColorStop(0.87, C.magenta);
  arc.addColorStop(1, C.magenta);
  g.beginPath();
  g.arc(cx, cy, R, start, end);
  g.strokeStyle = arc;
  g.shadowColor = C.violet;
  g.shadowBlur = 18;
  g.lineWidth = 16;
  g.stroke();
  g.shadowBlur = 0;

  g.beginPath();
  g.arc(cx, cy, R * 0.68, 0, Math.PI * 2);
  g.strokeStyle = 'rgba(100, 179, 250, 0.35)';
  g.lineWidth = 3;
  g.setLineDash([10, 9]);
  g.stroke();
  g.setLineDash([]);

  g.fillStyle = C.ice;
  g.shadowColor = C.magenta;
  g.shadowBlur = 14;
  g.beginPath();
  g.arc(cx + Math.cos(end) * R, cy + Math.sin(end) * R, 9, 0, Math.PI * 2);
  g.fill();
  g.shadowBlur = 0;

  setFont(g, 800, 64, font);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.shadowColor = C.cyan;
  g.shadowBlur = 12;
  g.fillText('87%', cx, cy - 4);
  g.shadowBlur = 0;
  setFont(g, 600, 18, font, 2);
  g.fillStyle = C.muted;
  g.fillText('ACCURACY', cx, cy + 42);
  g.textBaseline = 'alphabetic';
}

function bars(g: G, w: number, h: number, font: string) {
  header(g, font, 'PERFORMANCE', 26, 48, C.sky);
  setFont(g, 800, 34, font);
  g.textAlign = 'right';
  g.fillStyle = C.ice;
  g.fillText('1.2k', w - 28, 52);

  const values = [0.42, 0.6, 0.36, 0.74, 0.55, 0.88, 0.66, 0.95, 0.7];
  const x0 = 36;
  const x1 = w - 36;
  const base = h - 40;
  const top = 96;
  const step = (x1 - x0) / values.length;
  const bw = step * 0.56;
  values.forEach((v, i) => {
    const x = x0 + i * step + (step - bw) / 2;
    const y = base - v * (base - top);
    const grad = g.createLinearGradient(0, y, 0, base);
    grad.addColorStop(0, i % 3 === 2 ? C.magenta : i % 2 ? C.violet : C.cyan);
    grad.addColorStop(1, 'rgba(40, 70, 200, 0.25)');
    g.fillStyle = grad;
    g.shadowColor = i % 2 ? C.violet : C.cyan;
    g.shadowBlur = 10;
    rounded(g, x, y, bw, base - y, 6);
    g.fill();
    g.shadowBlur = 0;
  });
  g.strokeStyle = 'rgba(160, 200, 255, 0.5)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(x0 - 6, base + 1);
  g.lineTo(x1 + 6, base + 1);
  g.stroke();
}

function radar(g: G, w: number, h: number, font: string) {
  header(g, font, 'SCAN', 26, 48, C.cyan);
  const cx = w / 2;
  const cy = h / 2 + 18;
  const R = Math.min(w, h) * 0.34;
  g.strokeStyle = 'rgba(100, 200, 255, 0.35)';
  g.lineWidth = 2;
  for (const k of [1, 0.66, 0.33]) {
    g.beginPath();
    g.arc(cx, cy, R * k, 0, Math.PI * 2);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(cx - R, cy);
  g.lineTo(cx + R, cy);
  g.moveTo(cx, cy - R);
  g.lineTo(cx, cy + R);
  g.stroke();

  const sweep = g.createConicGradient(-Math.PI * 0.15, cx, cy);
  sweep.addColorStop(0, 'rgba(51, 211, 251, 0.55)');
  sweep.addColorStop(0.18, 'rgba(51, 211, 251, 0)');
  sweep.addColorStop(1, 'rgba(51, 211, 251, 0)');
  g.fillStyle = sweep;
  g.beginPath();
  g.moveTo(cx, cy);
  g.arc(cx, cy, R, -Math.PI * 0.15, Math.PI * 0.21);
  g.closePath();
  g.fill();

  for (const [a, k, col] of [
    [0.3, 0.62, C.cyan],
    [2.2, 0.8, C.magenta],
    [3.9, 0.45, C.cyan],
    [5.1, 0.72, C.violet],
  ] as const) {
    g.fillStyle = col;
    g.shadowColor = col;
    g.shadowBlur = 14;
    g.beginPath();
    g.arc(cx + Math.cos(a) * R * k, cy + Math.sin(a) * R * k, 7, 0, Math.PI * 2);
    g.fill();
  }
  g.shadowBlur = 0;
}

function map(g: G, w: number, h: number, font: string, land: LandMask | null) {
  header(g, font, 'GLOBAL NETWORK', 26, 48, C.sky);
  const x0 = 24;
  const y0 = 74;
  const mw = w - 48;
  const mh = h - 98;
  const cols = 64;
  const rows = 26;
  const rnd = random(7);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const u = (i + 0.5) / cols;
      // the map's rows span latitudes 75°N to 58°S, where the land is
      const lat = 75 - ((j + 0.5) / rows) * 133;
      const v = (90 - lat) / 180;
      const on = land ? land(u, v) : rnd() < 0.3;
      if (!on) continue;
      const x = x0 + u * mw;
      const y = y0 + ((j + 0.5) / rows) * mh;
      const k = u;
      g.fillStyle = k < 0.5 ? `rgba(100, 210, 255, ${0.55 + rnd() * 0.35})` : `rgba(170, 140, 255, ${0.55 + rnd() * 0.35})`;
      g.beginPath();
      g.arc(x, y, 3.2, 0, Math.PI * 2);
      g.fill();
    }
  }
  // routes between a few cities, as [longitude, latitude]
  const at = ([lon, lat]: readonly [number, number]) => [x0 + ((lon + 180) / 360) * mw, y0 + ((75 - lat) / 133) * mh] as const;
  const routes = [
    [[-74, 40.7], [-0.1, 51.5]],
    [[-0.1, 51.5], [55.3, 25.2]],
    [[55.3, 25.2], [103.8, 1.35]],
    [[103.8, 1.35], [139.7, 35.7]],
    [[-118.2, 34], [-46.6, -23.5]],
  ] as const;
  for (const [a, b] of routes) {
    const [ax, ay] = at(a);
    const [bx, by] = at(b);
    const mx = (ax + bx) / 2;
    const my = Math.min(ay, by) - Math.abs(bx - ax) * 0.28;
    g.beginPath();
    g.moveTo(ax, ay);
    g.quadraticCurveTo(mx, my, bx, by);
    glowLine(g, 'rgba(224, 64, 248, 0.9)', 10, 2.5);
    for (const [x, y] of [
      [ax, ay],
      [bx, by],
    ]) {
      g.fillStyle = C.ice;
      g.shadowColor = C.cyan;
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(x, y, 5.5, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
    }
  }
}

function neural(g: G, w: number, h: number, font: string) {
  header(g, font, 'NEURAL NET', 26, 48, C.magenta);
  const layers = [3, 5, 5, 2];
  const x0 = 64;
  const x1 = w - 64;
  const y0 = 100;
  const y1 = h - 52;
  const nodes = layers.map((n, l) =>
    Array.from({ length: n }, (_, i) => [x0 + ((x1 - x0) * l) / (layers.length - 1), y0 + ((y1 - y0) * (i + 0.5)) / n] as const),
  );
  const rnd = random(3);
  for (let l = 0; l < nodes.length - 1; l++) {
    for (const [ax, ay] of nodes[l]) {
      for (const [bx, by] of nodes[l + 1]) {
        g.strokeStyle = `rgba(${l % 2 ? '177, 103, 249' : '51, 211, 251'}, ${0.12 + rnd() * 0.4})`;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(ax, ay);
        g.lineTo(bx, by);
        g.stroke();
      }
    }
  }
  nodes.forEach((layer, l) =>
    layer.forEach(([x, y]) => {
      const col = l === 0 ? C.cyan : l === nodes.length - 1 ? C.magenta : C.peri;
      g.fillStyle = 'rgba(10, 20, 70, 0.9)';
      g.strokeStyle = col;
      g.lineWidth = 3;
      g.shadowColor = col;
      g.shadowBlur = 14;
      g.beginPath();
      g.arc(x, y, 13, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.shadowBlur = 0;
      g.fillStyle = col;
      g.beginPath();
      g.arc(x, y, 5, 0, Math.PI * 2);
      g.fill();
    }),
  );
}

function code(g: G, w: number, h: number, font: string) {
  for (const [i, col] of [C.magenta, C.violet, C.cyan].entries()) {
    g.fillStyle = col;
    g.beginPath();
    g.arc(32 + i * 24, 40, 7, 0, Math.PI * 2);
    g.fill();
  }
  setFont(g, 600, 19, font, 1);
  g.fillStyle = C.muted;
  g.textAlign = 'left';
  g.fillText('model.ts', 112, 47);

  const rnd = random(11);
  const palette = [C.violet, C.sky, C.cyan, C.magenta, 'rgba(190, 210, 255, 0.6)'];
  const lineH = 30;
  const indents = [0, 1, 2, 2, 1, 2, 3, 2, 1, 0];
  indents.forEach((indent, row) => {
    let x = 34 + indent * 30;
    const y = 82 + row * lineH;
    if (y > h - 30) return;
    g.fillStyle = 'rgba(140, 160, 230, 0.35)';
    setFont(g, 500, 15, font);
    g.textAlign = 'right';
    g.fillText(String(row + 1), 24, y + 6);
    const tokens = 2 + Math.floor(rnd() * 3);
    for (let t = 0; t < tokens && x < w - 60; t++) {
      const len = 30 + rnd() * 90;
      g.fillStyle = palette[Math.floor(rnd() * palette.length)];
      rounded(g, x, y - 5, Math.min(len, w - 40 - x), 11, 5.5);
      g.fill();
      x += len + 12;
    }
  });
  // a blinking-style cursor block
  g.fillStyle = C.cyan;
  g.shadowColor = C.cyan;
  g.shadowBlur = 12;
  g.fillRect(34 + 30, 82 + 9 * lineH - 9, 12, 20);
  g.shadowBlur = 0;
}

function stats(g: G, w: number, h: number, font: string) {
  header(g, font, 'UPTIME', 22, 44, C.cyan);
  setFont(g, 800, 52, font);
  g.textAlign = 'left';
  g.fillStyle = '#ffffff';
  g.shadowColor = C.cyan;
  g.shadowBlur = 10;
  g.fillText('99.9%', 24, 112);
  g.shadowBlur = 0;
  const pts = [0.5, 0.62, 0.48, 0.7, 0.58, 0.76, 0.66, 0.84, 0.78, 0.92];
  const x0 = 24;
  const x1 = w - 24;
  const y0 = 140;
  const y1 = h - 26;
  g.beginPath();
  pts.forEach((v, i) => {
    const x = x0 + ((x1 - x0) * i) / (pts.length - 1);
    const y = y1 - v * (y1 - y0);
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  });
  glowLine(g, C.magenta, 10, 3.5);
}

/**
 * A blank canvas for the atlas, `scale` times its full size (cell positions in UV space don't
 * change). Paint it with `paintPanelAtlas`; its size must never change after that.
 */
export function createAtlasCanvas(scale = 1): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(ATLAS_SIZE.width * scale);
  canvas.height = Math.round(ATLAS_SIZE.height * scale);
  return canvas;
}

/**
 * Draws every panel into the atlas canvas, replacing what was there. `font` is the page's
 * font-family list. The world map uses `land` when given (sampled from the Earth's own data map),
 * or a stand-in pattern.
 */
export function paintPanelAtlas(canvas: HTMLCanvasElement, font: string, land: LandMask | null) {
  const g = canvas.getContext('2d');
  if (!g) throw new Error('2D canvas is not available');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, canvas.width, canvas.height);
  // everything below is drawn in full-size atlas pixels
  const k = canvas.width / ATLAS_SIZE.width;
  g.setTransform(k, 0, 0, k, 0, 0);
  const draw: Record<PanelKind, (g: G, w: number, h: number) => void> = {
    analytics: (g, w, h) => analytics(g, w, h, font),
    gauge: (g, w, h) => gauge(g, w, h, font),
    bars: (g, w, h) => bars(g, w, h, font),
    radar: (g, w, h) => radar(g, w, h, font),
    map: (g, w, h) => map(g, w, h, font, land),
    neural: (g, w, h) => neural(g, w, h, font),
    code: (g, w, h) => code(g, w, h, font),
    stats: (g, w, h) => stats(g, w, h, font),
  };
  for (const kind of Object.keys(CELLS) as PanelKind[]) {
    const { x, y, w, h } = CELLS[kind];
    g.save();
    g.translate(x + PAD, y + PAD);
    g.beginPath();
    g.rect(-PAD, -PAD, w, h);
    g.clip();
    frame(g, w - PAD * 2, h - PAD * 2);
    draw[kind](g, w - PAD * 2, h - PAD * 2);
    g.restore();
  }
}

/**
 * Reads the land/water mask from the Earth's data map (red = water), shrunk to a small grid.
 * Resolves `null` if the image can't be read.
 */
export async function loadLandMask(url: string): Promise<LandMask | null> {
  try {
    const image = new Image();
    image.decoding = 'async';
    image.src = url;
    await image.decode();
    const W = 256;
    const H = 128;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return null;
    g.drawImage(image, 0, 0, W, H);
    const { data } = g.getImageData(0, 0, W, H);
    return (u, v) => {
      const x = Math.min(W - 1, Math.max(0, Math.floor(u * W)));
      const y = Math.min(H - 1, Math.max(0, Math.floor(v * H)));
      return data[(y * W + x) * 4] < 128;
    };
  } catch {
    return null;
  }
}
