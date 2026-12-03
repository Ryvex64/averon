/**
 * The banner at the top of the profile: the portfolio site's hero in miniature. The headline and
 * introduction on the left, the eyebrow and headline typing themselves out behind a caret; on the
 * right the holographic AI cube in its orbit rings, above a networked Earth.
 */
import { fmt, glow, linear, radial, random, roundRect, svgFile } from '../svg.mjs';
import { Typesetter } from '../type.mjs';

const W = 830;
const H = 400;
const EARTH = { x: 612, y: 915, r: 620 };
const CUBE = { x: 630, y: 150, s: 55 };
const TEXT_X = 46;
/** The introduction stops short of the Earth's glow. */
const LEAD_WIDTH = 336;

// ---------------------------------------------------------------------------------------------
// The cube, in 3D: rotated, then seen in perspective, as the site's shader does it
// ---------------------------------------------------------------------------------------------

function rotate([x, y, z], [ay, ax, az]) {
  const x1 = x * Math.cos(ay) + z * Math.sin(ay);
  const z1 = -x * Math.sin(ay) + z * Math.cos(ay);
  const y1 = y * Math.cos(ax) - z1 * Math.sin(ax);
  const z2 = y * Math.sin(ax) + z1 * Math.cos(ax);
  return [x1 * Math.cos(az) - y1 * Math.sin(az), x1 * Math.sin(az) + y1 * Math.cos(az), z2];
}

const CORNERS = Array.from({ length: 8 }, (_, i) => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);
const EDGES = CORNERS.flatMap((_, i) => [1, 2, 4].filter((bit) => !(i & bit)).map((bit) => [i, i | bit]));
// corners in order around each face, and the face's outward normal
const FACES = [
  { at: [1, 3, 7, 5], normal: [1, 0, 0] },
  { at: [0, 4, 6, 2], normal: [-1, 0, 0] },
  { at: [2, 6, 7, 3], normal: [0, 1, 0] },
  { at: [0, 1, 5, 4], normal: [0, -1, 0] },
  { at: [4, 5, 7, 6], normal: [0, 0, 1] },
  { at: [0, 2, 3, 1], normal: [0, 0, -1] },
];
// circuit traces on each face, in face coordinates from -1 to 1
const TRACES = [
  [[-0.82, -0.58], [-0.4, -0.58], [-0.22, -0.36], [0.36, -0.36]],
  [[-0.82, 0.62], [-0.5, 0.62], [-0.34, 0.8]],
  [[0.82, 0.5], [0.5, 0.5], [0.36, 0.66], [-0.1, 0.66]],
  [[0.82, -0.78], [0.52, -0.78]],
];

function cubeView(turn, size, centre) {
  const camera = 7;
  const project = (p) => {
    const [x, y, z] = rotate(p, turn);
    const k = camera / (camera - z);
    return [centre.x + x * size * k, centre.y - y * size * k];
  };
  const corners = CORNERS.map(project);
  const faces = FACES.map((face) => ({ ...face, visible: rotate(face.normal, turn)[2] > 0 }));
  const front = EDGES.map(([a, b]) => faces.some((f) => f.visible && f.at.includes(a) && f.at.includes(b)));
  return { project, corners, faces, front };
}

const pathOf = (points, close = false) => `M${points.map(([x, y]) => `${fmt(x)} ${fmt(y)}`).join('L')}${close ? 'z' : ''}`;

function drawCube(T, type, defs) {
  const turn = [0.62, 0.42, -0.1];
  const cube = cubeView(turn, CUBE.s, CUBE);
  const inner = cubeView([turn[0] + 0.32, turn[1] - 0.08, turn[2] + 0.05], CUBE.s * 0.6, CUBE);
  const out = [];

  const halo = glow('cubeGlow', CUBE.x, CUBE.y, 126, T.cubeGlow, T.id === 'dark' ? 0.55 : 0.45);
  defs.push(halo.def);
  out.push(halo.svg);

  // far edges, seen through the glass, then the inner frame
  const edge = ([a, b], { corners }) => `M${fmt(corners[a][0])} ${fmt(corners[a][1])}L${fmt(corners[b][0])} ${fmt(corners[b][1])}`;
  out.push(`<path d="${EDGES.filter((_, i) => !cube.front[i]).map((e) => edge(e, cube)).join('')}" stroke="${T.cubeBack}" stroke-width="1.1" stroke-opacity="0.45"/>`);
  out.push(`<path d="${EDGES.map((e) => edge(e, inner)).join('')}" stroke="${T.cubeInner}" stroke-width="1" stroke-opacity="0.55"/>`);

  // the label, extruded backwards in layers like the shader's eight
  const back = rotate([0, 0, -1], turn);
  const len = Math.hypot(back[0], back[1]) || 1;
  const [dx, dy] = [(back[0] / len) * 1.15, (-back[1] / len) * 1.15];
  const size = 46;
  const baseline = CUBE.y + size * 0.36;
  const lit = T.label !== null;
  for (let k = 7; k >= 1; k--) {
    const tint = k > 3 ? T.labelDepth[0] : T.labelDepth[1];
    const opacity = lit ? 0.12 + (7 - k) * 0.06 : 0.1 + (7 - k) * 0.05;
    out.push(type.line('AI', { x: CUBE.x + dx * k, y: baseline + dy * k, size, weight: 800, anchor: 'middle', fill: tint, opacity }).svg);
  }
  out.push(
    type.line('AI', {
      x: CUBE.x,
      y: baseline,
      size,
      weight: 800,
      anchor: 'middle',
      fill: lit ? T.label : { gradient: T.g2 },
      stroke: lit ? { color: T.labelGlow, width: 6, opacity: 0.3 } : { color: T.labelGlow, width: 2.5, opacity: 0.9 },
    }).svg,
  );

  // glass faces with circuit traces
  defs.push(linear('face', T.cubeFace, CUBE.x - CUBE.s, CUBE.y - CUBE.s, CUBE.x + CUBE.s, CUBE.y + CUBE.s));
  for (const face of cube.faces.filter((f) => f.visible)) {
    const pts = face.at.map((i) => cube.corners[i]);
    out.push(`<path d="${pathOf(pts, true)}" fill="url(#face)"/>`);
    const [a, b, , d] = face.at.map((i) => CORNERS[i]);
    const middle = face.at.map((i) => CORNERS[i]).reduce((m, p) => m.map((v, j) => v + p[j] / 4), [0, 0, 0]);
    const U = b.map((v, j) => (v - a[j]) / 2);
    const V = d.map((v, j) => (v - a[j]) / 2);
    const onFace = ([u, v]) => cube.project(middle.map((m, j) => m + u * U[j] + v * V[j]));
    const traces = TRACES.map((trace) => trace.map(onFace));
    out.push(`<path d="${traces.map((t) => pathOf(t)).join('')}" stroke="${T.traces}" stroke-width="0.8" stroke-opacity="0.5" stroke-linejoin="round"/>`);
    out.push(traces.map((t) => `<circle cx="${fmt(t.at(-1)[0])}" cy="${fmt(t.at(-1)[1])}" r="1.2" fill="${T.traces}" fill-opacity="0.8"/>`).join(''));
  }

  // near edges, lit like neon tubes
  const xs = cube.corners.map((c) => c[0]);
  defs.push(linear('edge', T.cubeEdge, Math.min(...xs), CUBE.y - CUBE.s, Math.max(...xs), CUBE.y + CUBE.s));
  const near = EDGES.filter((_, i) => cube.front[i]).map((e) => edge(e, cube)).join('');
  out.push(`<path d="${near}" stroke="${T.cubeHalo}" stroke-width="8" stroke-opacity="0.2" stroke-linecap="round"/>`);
  out.push(`<path d="${near}" stroke="url(#edge)" stroke-width="3" stroke-opacity="${T.cubeCore ? 0.6 : 1}" stroke-linecap="round"/>`);
  if (T.cubeCore) out.push(`<path d="${near}" stroke="${T.cubeCore}" stroke-width="1.2" stroke-linecap="round"/>`);
  const visibleCorners = new Set(EDGES.filter((_, i) => cube.front[i]).flat());
  out.push(
    [...visibleCorners]
      .map((i) => `<circle cx="${fmt(cube.corners[i][0])}" cy="${fmt(cube.corners[i][1])}" r="2" fill="${T.cubeCore ?? T.hub}"/>`)
      .join(''),
  );
  return out.join('');
}

// ---------------------------------------------------------------------------------------------
// Orbit rings around the cube: the far half behind it, the near half in front (as AboutArt does)
// ---------------------------------------------------------------------------------------------

const RINGS = [
  { rx: 196, ry: 50, tilt: -9, opacity: 0.55 },
  { rx: 166, ry: 37, tilt: -16, opacity: 1 },
  { rx: 128, ry: 29, tilt: 8, opacity: 0.85 },
];

function ringHalf(T, half) {
  return RINGS.map(({ rx, ry, tilt, opacity }) => {
    const { x, y } = CUBE;
    const d = half === 'back' ? `M${x - rx} ${y}A${rx} ${ry} 0 0 1 ${x + rx} ${y}` : `M${x + rx} ${y}A${rx} ${ry} 0 0 1 ${x - rx} ${y}`;
    return `<g transform="rotate(${tilt} ${x} ${y})" opacity="${fmt(half === 'back' ? opacity * 0.7 : opacity)}"><path d="${d}" stroke="url(#ring)" stroke-width="5" stroke-opacity="${T.id === 'dark' ? 0.14 : 0.1}"/><path d="${d}" stroke="url(#ring)" stroke-width="1.5" stroke-linecap="round"/></g>`;
  }).join('');
}

/** A comet running round the middle ring: a faint tail with a bright head at its front. */
function comet() {
  const { rx, ry, tilt } = RINGS[1];
  const { x, y } = CUBE;
  const d = `M${x - rx} ${y}A${rx} ${ry} 0 0 1 ${x + rx} ${y}A${rx} ${ry} 0 0 1 ${x - rx} ${y}`;
  return (
    `<g transform="rotate(${tilt} ${x} ${y})">` +
    `<path class="tail" d="${d}" pathLength="100" stroke="url(#ring)" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="16 84" stroke-dashoffset="70" stroke-opacity="0.45"/>` +
    `<path class="head" d="${d}" pathLength="100" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.6 99.4" stroke-dashoffset="54.6"/>` +
    '</g>'
  );
}

// ---------------------------------------------------------------------------------------------
// The Earth: a cap of the planet with a light grid, routes between hubs, city lights and a lit limb
// ---------------------------------------------------------------------------------------------

/** A point on the visible cap: `deg` from straight up, `depth` px in from the limb. */
const onEarth = (deg, depth) => {
  const a = (deg * Math.PI) / 180;
  const r = EARTH.r - depth;
  return [EARTH.x + r * Math.sin(a), EARTH.y - r * Math.cos(a)];
};

const HUBS = [
  [-24, 22],
  [-13, 50],
  [-4, 20],
  [6, 60],
  [14, 24],
  [23, 42],
  [-18, 76],
];
const ROUTES = [
  [0, 2],
  [2, 4],
  [1, 3],
  [3, 5],
  [2, 3],
  [0, 1],
  [6, 1],
  [4, 5],
];

function drawEarth(T, defs, rnd) {
  const { x, y, r } = EARTH;
  const out = [];
  defs.push(`<clipPath id="earth"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>`);

  // haze above the limb, the planet, then its grid
  defs.push(radial('haze', [[(r - 8) / (r + 34), T.haze, 0], [r / (r + 34), T.haze, T.hazeOpacity], [1, T.haze, 0]], x, y, r + 34));
  out.push(`<circle cx="${x}" cy="${y}" r="${r + 34}" fill="url(#haze)"/>`);
  defs.push(radial('earthFill', T.earth, x, y - r, r * 0.9));
  out.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="url(#earthFill)"/>`);

  const grid = [];
  for (const [inset, opacity] of [[12, 1], [30, 0.85], [54, 0.7], [84, 0.55], [120, 0.4]]) {
    grid.push(`<circle cx="${x}" cy="${y}" r="${r - inset}" stroke-opacity="${opacity}"/>`);
  }
  for (let deg = -40; deg <= 40; deg += 8) {
    const [ex, ey] = onEarth(deg, 0);
    grid.push(`<path d="M${x} ${y}L${fmt(ex)} ${fmt(ey)}" stroke-opacity="0.75"/>`);
  }
  out.push(`<g clip-path="url(#earth)" stroke="${T.grid}" stroke-width="0.8" opacity="${T.gridOpacity * 2.2}">${grid.join('')}</g>`);

  // routes: arcs bowed away from the centre, each with a pulse travelling along it
  const hubs = HUBS.map(([deg, depth]) => onEarth(deg, depth));
  const routes = ROUTES.map(([a, b]) => {
    const [ax, ay] = hubs[a];
    const [bx, by] = hubs[b];
    const [mx, my] = [(ax + bx) / 2, (ay + by) / 2];
    const [nx, ny] = [mx - x, my - y];
    const k = (0.22 * Math.hypot(bx - ax, by - ay)) / Math.hypot(nx, ny);
    return `M${fmt(ax)} ${fmt(ay)}Q${fmt(mx + nx * k)} ${fmt(my + ny * k)} ${fmt(bx)} ${fmt(by)}`;
  });
  out.push(`<g clip-path="url(#earth)">`);
  out.push(`<path d="${routes.join('')}" stroke="${T.routes}" stroke-width="1" stroke-opacity="0.55"/>`);
  routes.forEach((d, i) => {
    out.push(`<path class="pulse p${i % 4}" d="${d}" pathLength="100" stroke="${T.hubGlow}" stroke-width="2" stroke-linecap="round" stroke-dasharray="9 200" stroke-dashoffset="9"/>`);
  });

  // city lights clustered round the hubs
  const lights = [];
  for (const [hx, hy] of hubs) {
    for (let i = 0; i < 7; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 3 + rnd() * 16;
      lights.push(`<circle cx="${fmt(hx + Math.cos(a) * d)}" cy="${fmt(hy + Math.sin(a) * d * 0.6)}" r="${fmt(0.5 + rnd() * 0.7)}" fill-opacity="${fmt(0.35 + rnd() * 0.55)}"/>`);
    }
  }
  out.push(`<g fill="${T.cityLights}">${lights.join('')}</g>`);
  out.push('</g>');
  out.push(
    hubs
      .map(([hx, hy], i) => `<g class="${i % 2 ? 'tw2' : 'tw3'}"><circle cx="${fmt(hx)}" cy="${fmt(hy)}" r="6" fill="${T.hubGlow}" fill-opacity="0.22"/><circle cx="${fmt(hx)}" cy="${fmt(hy)}" r="2" fill="${T.hub}"/></g>`)
      .join(''),
  );

  // the lit limb: a soft wide glow under a thin bright line
  defs.push(linear('limb', T.limb, x - 380, 0, x + 360, 0));
  const limb = `<circle cx="${x}" cy="${y}" r="${r}" stroke="url(#limb)"`;
  out.push(`${limb} stroke-width="22" stroke-opacity="${T.id === 'dark' ? 0.08 : 0.07}"/>`);
  out.push(`${limb} stroke-width="8" stroke-opacity="${T.id === 'dark' ? 0.24 : 0.2}"/>`);
  out.push(`${limb} stroke-width="2"/>`);
  return out.join('');
}

// ---------------------------------------------------------------------------------------------
// Sky: nebulae and stars, kept calm behind the words (as the site's shader does)
// ---------------------------------------------------------------------------------------------

function drawSky(T, defs, rnd) {
  const out = [];
  T.nebulae.forEach(([cx, cy, r, color, opacity], i) => {
    const g = glow(`neb${i}`, cx, cy, r, color, opacity);
    defs.push(g.def);
    out.push(g.svg);
  });

  const groups = { still: [], tw1: [], tw2: [], tw3: [], tw4: [] };
  for (let i = 0; i < 190; i++) {
    const sx = rnd() * W;
    const sy = rnd() * H;
    const size = 0.35 + rnd() ** 3 * 1.15;
    const color = T.stars[Math.floor(rnd() * T.stars.length)];
    let opacity = (0.25 + rnd() * 0.7) * T.starOpacity;
    const group = ['still', 'still', 'tw1', 'tw2', 'tw3', 'tw4'][Math.floor(rnd() * 6)];
    if (Math.hypot(sx - EARTH.x, sy - EARTH.y) < EARTH.r + 4) continue;
    if (sx < 460 && sy > 48 && sy < 340) opacity *= 0.4;
    groups[group].push(`<circle cx="${fmt(sx)}" cy="${fmt(sy)}" r="${fmt(size)}" fill="${color}" fill-opacity="${fmt(opacity)}"/>`);
  }

  // a few bright stars with cross flares
  const flares = [
    [492, 40, 1],
    [790, 112, 0.9],
    [758, 236, 0.75],
    [404, 22, 0.7],
    [812, 36, 0.6],
    [470, 268, 0.55],
  ];
  for (const [fx, fy, k] of flares) {
    const color = T.stars[3];
    const arm = 9 * k;
    groups.tw1.push(
      `<g opacity="${fmt(T.starOpacity * k)}"><circle cx="${fx}" cy="${fy}" r="${fmt(4 * k)}" fill="${color}" fill-opacity="0.18"/>` +
        `<path d="M${fmt(fx - arm)} ${fy}H${fmt(fx + arm)}M${fx} ${fmt(fy - arm)}V${fmt(fy + arm)}" stroke="${color}" stroke-width="0.7" stroke-opacity="0.7" stroke-linecap="round"/>` +
        `<circle cx="${fx}" cy="${fy}" r="1.3" fill="${color}"/></g>`,
    );
  }
  for (const [name, stars] of Object.entries(groups)) {
    out.push(name === 'still' ? stars.join('') : `<g class="${name}">${stars.join('')}</g>`);
  }
  return out.join('');
}

function drawParticles(T, rnd) {
  const out = [];
  for (let i = 0; i < 34; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 70 + rnd() * 92;
    const px = CUBE.x + Math.cos(a) * d;
    const py = CUBE.y + Math.sin(a) * d * 0.62;
    const color = T.particles[i % T.particles.length];
    if (px < 470 || py > 262) continue;
    out.push(`<circle class="${['tw1', 'tw2', 'tw3', 'tw4'][i % 4]}" cx="${fmt(px)}" cy="${fmt(py)}" r="${fmt(0.5 + rnd() * 1.1)}" fill="${color}" fill-opacity="${fmt(0.5 + rnd() * 0.5)}"/>`);
  }
  return out.join('');
}

// ---------------------------------------------------------------------------------------------
// Typing: the eyebrow and the headline appear a character at a time, behind a caret
// ---------------------------------------------------------------------------------------------

/** The pace, in seconds. The caret blinks once before the first character. */
const TYPING = { start: 0.9, eyebrow: 0.045, title: 0.065, jitter: 0.025, space: 0.05, afterEyebrow: 0.45, newLine: 0.3 };

/**
 * When each character of each line appears: the eyebrow briskly, then the headline at a typist's
 * uneven pace, with a breath after each space and at the end of each line.
 */
function typingSchedule(lines, rnd) {
  let t = TYPING.start;
  return lines.map((text, n) => {
    const times = [...text].map((ch) => {
      const at = t;
      t += n === 0 ? TYPING.eyebrow : TYPING.title + (rnd() * 2 - 1) * TYPING.jitter + (ch === ' ' ? TYPING.space : 0);
      return at;
    });
    t += n === 0 ? TYPING.afterEyebrow : TYPING.newLine;
    return times;
  });
}

/**
 * The caret: before the first character it blinks; then it sits after each character until the
 * next one appears; after the last it blinks on. `lines` are `{ glyphs, times, y, size }`.
 * Every caret starts hidden, so with reduced motion (no animation at all) none shows.
 */
function carets(lines, color) {
  const bar = (x, { y, size }) => {
    const w = Math.max(1.6, size * 0.075);
    return `<rect x="${fmt(x)}" y="${fmt(y - size * 0.82)}" width="${fmt(w)}" height="${fmt(size * 0.98)}" rx="${fmt(w / 2)}" fill="${color}"/>`;
  };
  const gap = (size) => Math.max(1.2, size * 0.06);
  const stops = lines.flatMap((line) =>
    line.glyphs.map((g, i) => ({ line, at: line.times[i], x: (line.glyphs[i + 1]?.left ?? g.right) + gap(line.size) })),
  );
  const out = [`<g class="slot" opacity="0" style="animation-duration:${fmt(stops[0].at, 3)}s"><g class="blink">${bar(lines[0].glyphs[0].left, lines[0])}</g></g>`];
  stops.forEach((stop, i) => {
    const next = stops[i + 1];
    out.push(
      next
        ? `<g class="slot" opacity="0" style="animation-delay:${fmt(stop.at, 3)}s;animation-duration:${fmt(next.at - stop.at, 3)}s">${bar(stop.x, stop.line)}</g>`
        : `<g class="show" opacity="0" style="animation-delay:${fmt(stop.at, 3)}s"><g class="blink">${bar(stop.x, stop.line)}</g></g>`,
    );
  });
  return out.join('');
}

// Each character switches on at its moment, over 10 ms: less than a frame. (A steps() timing
// would avoid even that, but Chrome then fails to show the characters while it's running.)
const TYPING_CSS =
  '.typed{animation:typed .01s linear both}@keyframes typed{from{opacity:0}to{opacity:1}}' +
  '.slot{animation-name:on;animation-timing-function:linear}.show{animation:on .01s linear forwards}@keyframes on{from,to{opacity:1}}' +
  '.blink{animation:blink .9s steps(1,end) infinite}@keyframes blink{0%{opacity:1}50%{opacity:0}}';

// ---------------------------------------------------------------------------------------------
// The words, as the site sets them
// ---------------------------------------------------------------------------------------------

function drawCopy(T, type, copy) {
  const out = [];
  const hello = { size: 12.5, weight: 600, tracking: 0.06 };
  const title = { size: 38, weight: 800, tracking: -0.025 };
  const lines = [copy.hello, ...copy.title.map((line) => line.map((piece) => piece.text).join(''))];
  const schedule = typingSchedule(lines, random(17));
  const typed = [];

  const eyebrow = type.line(copy.hello, { x: TEXT_X, y: 82, ...hello, fill: { gradient: T.hello }, typing: (i) => schedule[0][i] });
  out.push(eyebrow.svg);
  typed.push({ glyphs: eyebrow.glyphs, times: schedule[0], y: 82, size: hello.size });

  copy.title.forEach((line, n) => {
    const pieces = line.map(({ text, accent }) => ({ text, fill: accent ? { gradient: T[accent] } : T.text }));
    const y = 134 + n * 42;
    const run = type.runs(pieces, { x: TEXT_X, y, ...title, typing: (i) => schedule[n + 1][i] });
    out.push(run.svg);
    typed.push({ glyphs: run.glyphs, times: schedule[n + 1], y, size: title.size });
  });
  for (const line of typed) {
    if (line.glyphs.length !== line.times.length) throw new Error('Typing: a line set as more or fewer glyphs than it has characters');
  }
  out.push(carets(typed, T.accent[0][1]));

  // roles, with dots between
  const role = { size: 13, weight: 500 };
  let rx = TEXT_X;
  copy.roles.forEach((text, i) => {
    if (i > 0) {
      out.push(`<circle cx="${fmt(rx + 10)}" cy="${fmt(250 - 4.4)}" r="1.8" fill="${T.muted}"/>`);
      rx += 20;
    }
    const part = type.line(text, { x: rx, y: 250, ...role, fill: T.text });
    out.push(part.svg);
    rx += part.width;
  });

  // the introduction, as the site's hero has it
  const lead = { size: 13.5, weight: 400 };
  type.wrap(copy.lead, lead, LEAD_WIDTH).forEach((line, i) => {
    out.push(type.line(line, { x: TEXT_X, y: 288 + i * 21, ...lead, fill: T.muted }).svg);
  });
  return out.join('');
}

export function hero(T, copy) {
  const type = new Typesetter();
  const rnd = random(20261204);
  const defs = [`<clipPath id="frame"><path d="${roundRect(0, 0, W, H, 20)}"/></clipPath>`];

  const sky = drawSky(T, defs, rnd);
  const earth = drawEarth(T, defs, rnd);
  defs.push(linear('ring', T.rings, CUBE.x - 200, 0, CUBE.x + 200, 0));
  const cube = drawCube(T, type, defs);
  const particles = drawParticles(T, rnd);
  const words = drawCopy(T, type, copy);
  defs.push(linear('frameEdge', [[0, T.edgeTop], [1, T.edgeBottom]], 0, 0, 0, H));

  const body =
    `<g clip-path="url(#frame)"><rect width="${W}" height="${H}" fill="${T.bg}"/>${sky}${earth}` +
    `${ringHalf(T, 'back')}${comet()}<g class="bob">${cube}</g>${ringHalf(T, 'front')}${particles}${words}</g>` +
    `<path d="${roundRect(0.5, 0.5, W - 1, H - 1, 19.5)}" stroke="url(#frameEdge)"/>`;

  const motion =
    '.tw1{animation:tw 3.4s ease-in-out infinite}.tw2{animation:tw 4.6s ease-in-out -1.5s infinite}' +
    '.tw3{animation:tw 5.8s ease-in-out -3.1s infinite}.tw4{animation:tw 2.8s ease-in-out -.8s infinite}' +
    '@keyframes tw{0%,100%{opacity:1}50%{opacity:.25}}' +
    '.bob{animation:bob 6s ease-in-out infinite}@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}' +
    '.tail{animation:tail 9s linear infinite}@keyframes tail{from{stroke-dashoffset:100}to{stroke-dashoffset:0}}' +
    '.head{animation:head 9s linear infinite}@keyframes head{from{stroke-dashoffset:84.6}to{stroke-dashoffset:-15.4}}' +
    '.pulse{animation:pulse 4.8s linear infinite}.p1{animation-delay:-1.2s}.p2{animation-delay:-2.6s}.p3{animation-delay:-3.7s}' +
    '@keyframes pulse{from{stroke-dashoffset:9}to{stroke-dashoffset:-100}}' +
    TYPING_CSS;

  return svgFile({ width: W, height: H, label: copy.alt, defs: defs.join('') + type.defs(), motion, body });
}
