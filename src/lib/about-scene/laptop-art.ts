/** The laptop's printed surfaces, drawn with Canvas 2D: the display's picture and the speaker grilles. */

type G = CanvasRenderingContext2D;

function canvas2d(w: number, h: number): [HTMLCanvasElement, G] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('2D canvas is not available');
  return [c, g];
}

/** Deterministic pseudo-random numbers, so the picture is the same on every load. */
function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * The display (16:10): a dark studio app in the site's colours, with a sidebar, a code editor, a
 * chart card, and a terminal line at the bottom.
 */
export function drawScreen(font: string): HTMLCanvasElement {
  const W = 1280;
  const H = 800;
  const [c, g] = canvas2d(W, H);
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#070c2a');
  bg.addColorStop(1, '#150a38');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // title bar
  g.fillStyle = 'rgba(255, 255, 255, 0.05)';
  g.fillRect(0, 0, W, 52);
  for (const [i, col] of ['#e040f8', '#b167f9', '#33d3fb'].entries()) {
    g.fillStyle = col;
    g.beginPath();
    g.arc(30 + i * 26, 26, 8, 0, Math.PI * 2);
    g.fill();
  }
  g.font = `600 22px ${font}`;
  g.fillStyle = 'rgba(205, 222, 255, 0.75)';
  g.textBaseline = 'middle';
  g.fillText('averon.dev — studio', 128, 27);

  // sidebar
  g.fillStyle = 'rgba(255, 255, 255, 0.035)';
  g.fillRect(0, 52, 76, H - 52);
  ['#33d3fb', '#8f99f9', '#b167f9', '#e040f8', '#64b3fa'].forEach((col, i) => {
    g.strokeStyle = col;
    g.lineWidth = 3;
    g.globalAlpha = i === 0 ? 1 : 0.55;
    g.beginPath();
    g.roundRect(22, 84 + i * 68, 32, 32, 9);
    g.stroke();
    g.globalAlpha = 1;
  });

  // code editor
  const rnd = random(5);
  const tokens = ['#b167f9', '#64b3fa', '#33d3fb', '#e040f8', 'rgba(195, 212, 255, 0.6)'];
  const indents = [0, 1, 2, 2, 1, 2, 3, 3, 2, 1, 1, 2, 1, 0];
  indents.forEach((indent, row) => {
    const y = 92 + row * 40;
    g.fillStyle = 'rgba(140, 160, 230, 0.35)';
    g.font = `500 17px ${font}`;
    g.textAlign = 'right';
    g.fillText(String(row + 1), 128, y + 7);
    let x = 150 + indent * 30;
    const n = 2 + Math.floor(rnd() * 3);
    for (let t = 0; t < n && x < 640; t++) {
      const len = 34 + rnd() * 110;
      g.fillStyle = tokens[Math.floor(rnd() * tokens.length)];
      g.beginPath();
      g.roundRect(x, y, len, 14, 7);
      g.fill();
      x += len + 14;
    }
  });
  g.textAlign = 'left';

  // chart card
  const cx = 700;
  const cy = 84;
  const cw = 548;
  const ch = 330;
  g.fillStyle = 'rgba(40, 70, 200, 0.16)';
  g.strokeStyle = 'rgba(100, 200, 255, 0.45)';
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(cx, cy, cw, ch, 18);
  g.fill();
  g.stroke();
  g.font = `700 20px ${font}`;
  g.fillStyle = 'rgba(200, 222, 255, 0.85)';
  g.fillText('MODEL ACCURACY', cx + 26, cy + 36);
  g.font = `800 36px ${font}`;
  g.fillStyle = '#33d3fb';
  g.textAlign = 'right';
  g.fillText('98.6%', cx + cw - 26, cy + 40);
  g.textAlign = 'left';
  const pts = [0.22, 0.38, 0.33, 0.52, 0.47, 0.63, 0.58, 0.76, 0.7, 0.88];
  const px = (i: number) => cx + 30 + (i * (cw - 60)) / (pts.length - 1);
  const py = (v: number) => cy + ch - 30 - v * (ch - 110);
  g.beginPath();
  pts.forEach((v, i) => (i ? g.lineTo(px(i), py(v)) : g.moveTo(px(i), py(v))));
  g.lineTo(px(pts.length - 1), cy + ch - 30);
  g.lineTo(px(0), cy + ch - 30);
  g.closePath();
  const area = g.createLinearGradient(0, cy + 80, 0, cy + ch);
  area.addColorStop(0, 'rgba(51, 211, 251, 0.35)');
  area.addColorStop(1, 'rgba(51, 211, 251, 0)');
  g.fillStyle = area;
  g.fill();
  g.beginPath();
  pts.forEach((v, i) => (i ? g.lineTo(px(i), py(v)) : g.moveTo(px(i), py(v))));
  const line = g.createLinearGradient(cx, 0, cx + cw, 0);
  line.addColorStop(0, '#33d3fb');
  line.addColorStop(1, '#b167f9');
  g.strokeStyle = line;
  g.lineWidth = 5;
  g.shadowColor = '#33d3fb';
  g.shadowBlur = 14;
  g.stroke();
  g.shadowBlur = 0;

  // small stat tiles
  [
    ['LATENCY', '42 ms', '#8f99f9'],
    ['REQUESTS', '1.2M', '#e040f8'],
  ].forEach(([label, value, col], i) => {
    const x = cx + i * 284;
    const y = cy + ch + 24;
    g.fillStyle = 'rgba(40, 70, 200, 0.14)';
    g.strokeStyle = 'rgba(143, 153, 249, 0.4)';
    g.beginPath();
    g.roundRect(x, y, 264, 118, 16);
    g.fill();
    g.stroke();
    g.font = `600 17px ${font}`;
    g.fillStyle = 'rgba(190, 210, 255, 0.7)';
    g.fillText(label, x + 22, y + 34);
    g.font = `800 38px ${font}`;
    g.fillStyle = col;
    g.fillText(value, x + 22, y + 84);
  });

  // terminal line
  g.fillStyle = 'rgba(0, 0, 0, 0.3)';
  g.fillRect(76, H - 92, W - 76, 92);
  g.font = `600 22px ${font}`;
  g.fillStyle = '#33d3fb';
  g.fillText('›', 104, H - 44);
  g.fillStyle = 'rgba(210, 225, 255, 0.85)';
  g.fillText('deploy --edge   ✓ build complete in 2.4s', 130, H - 44);
  g.fillStyle = '#33d3fb';
  g.fillRect(620, H - 58, 12, 26);
  return c;
}

/** A speaker grille: rows of perforations, white on transparent, for use as an alpha map. */
export function drawGrille(): HTMLCanvasElement {
  const W = 64;
  const H = 512;
  const [c, g] = canvas2d(W, H);
  g.fillStyle = '#fff';
  for (let y = 6; y < H - 4; y += 9) {
    const shift = (Math.round(y / 9) % 2) * 4.5;
    for (let x = 8 + shift; x < W - 6; x += 9) {
      g.beginPath();
      g.arc(x, y, 2.4, 0, Math.PI * 2);
      g.fill();
    }
  }
  return c;
}
