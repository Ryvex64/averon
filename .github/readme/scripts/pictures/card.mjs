/**
 * A card for one kind of work: a glass panel lit from above, as on the portfolio site, with an
 * icon, a title, a few lines and the tools involved. Cards share a height, from `cardHeight`.
 */
import { fmt, glow, linear, roundRect, svgFile } from '../svg.mjs';
import { Typesetter } from '../type.mjs';

const W = 270;
const PAD = 22;
const TITLE = { size: 16.5, weight: 700, tracking: -0.01 };
const BODY = { size: 12.5, weight: 400 };
const BODY_LEADING = 19;
const BODY_TOP = 118;
const CHIP = { size: 10.5, weight: 600, tracking: 0.02 };

/** Line icons on a 24 x 24 grid. `faint` parts are drawn thin, `twinkle` parts filled and gently pulsing. */
const ICONS = {
  // sparkles, as AI is usually marked
  ai: {
    line: 'M10 3c.8 4.6 2.9 6.7 7.5 7.5-4.6.8-6.7 2.9-7.5 7.5-.8-4.6-2.9-6.7-7.5-7.5C7.1 9.7 9.2 7.6 10 3z',
    twinkle: 'M18.5 2.6c.3 1.7 1.1 2.5 2.8 2.8-1.7.3-2.5 1.1-2.8 2.8-.3-1.7-1.1-2.5-2.8-2.8 1.7-.3 2.5-1.1 2.8-2.8zM18 16.2c.25 1.35.9 2 2.25 2.25-1.35.25-2 .9-2.25 2.25-.25-1.35-.9-2-2.25-2.25 1.35-.25 2-.9 2.25-2.25z',
  },
  // a small neural network: two inputs, three hidden nodes, one output
  model: {
    faint: 'M5 8l7-3M5 8l7 4M5 8l7 11M5 16l7-11M5 16l7-4M5 16l7 3M12 5l7 7M12 12h7M12 19l7-7',
    line: 'M3 8a2 2 0 1 0 4 0 2 2 0 1 0-4 0zM3 16a2 2 0 1 0 4 0 2 2 0 1 0-4 0zM10 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0zM10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0zM10 19a2 2 0 1 0 4 0 2 2 0 1 0-4 0z',
    twinkle: 'M16.6 12a2.4 2.4 0 1 0 4.8 0 2.4 2.4 0 1 0-4.8 0z',
  },
  // a browser window with code in it
  web: {
    line: 'M5 4.5h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM3 8.8h18M10 12.6l-2.2 2.2 2.2 2.2M14 12.6l2.2 2.2-2.2 2.2',
    twinkle: 'M5.6 6.65a.75.75 0 1 0 1.5 0 .75.75 0 1 0-1.5 0zM8.1 6.65a.75.75 0 1 0 1.5 0 .75.75 0 1 0-1.5 0z',
  },
  // a phone
  mobile: {
    line: 'M9 2.5h6a2.5 2.5 0 0 1 2.5 2.5v14a2.5 2.5 0 0 1-2.5 2.5H9A2.5 2.5 0 0 1 6.5 19V5A2.5 2.5 0 0 1 9 2.5zM10.5 5.5h3',
    twinkle: 'M10.9 18.2a1.1 1.1 0 1 0 2.2 0 1.1 1.1 0 1 0-2.2 0z',
  },
  sky: {
    line: 'M11 3c.7 4.3 2.7 6.3 7 7-4.3.7-6.3 2.7-7 7-.7-4.3-2.7-6.3-7-7 4.3-.7 6.3-2.7 7-7z',
    twinkle: 'M18.5 15.2c.3 1.6 1.1 2.4 2.8 2.8-1.7.3-2.5 1.1-2.8 2.8-.3-1.7-1.1-2.5-2.8-2.8 1.7-.4 2.5-1.2 2.8-2.8zM5.5 18.4a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2z',
  },
  earth: {
    line: 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 3.5c-2.6 2.4-3.9 5.2-3.9 8.5s1.3 6.1 3.9 8.5c2.6-2.4 3.9-5.2 3.9-8.5S14.6 5.9 12 3.5zM3.5 12h17',
    twinkle: 'M8.1 12a1.5 1.5 0 1 1 0 .01zM15.9 7.3a1.4 1.4 0 1 1 0 .01z',
  },
  cube: {
    line: 'M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4zM4 7.4l8 4.6 8-4.6M12 12v9.2',
    twinkle: 'M12 10.6a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8z',
  },
  calm: {
    line: 'M19.5 14.3A7.8 7.8 0 1 1 9.7 4.5a6.2 6.2 0 0 0 9.8 9.8z',
    twinkle: 'M17.6 3.2c.22 1.2.78 1.76 2 2-1.22.22-1.78.78-2 2-.22-1.22-.78-1.78-2-2 1.22-.24 1.78-.8 2-2z',
  },
  edge: {
    line: 'M7.2 18.5h9.6a4.3 4.3 0 0 0 .5-8.57 5.8 5.8 0 0 0-11.2 1.3A3.65 3.65 0 0 0 7.2 18.5z',
    twinkle: 'M12.9 9.6l-3 4.4h2.6l-1 3.6 3.3-4.7h-2.6z',
  },
  found: {
    line: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.3 15.3l5.2 5.2',
    twinkle: 'M10.5 7.6c.25 1.5.95 2.15 2.4 2.4-1.45.25-2.15.95-2.4 2.4-.25-1.45-.95-2.15-2.4-2.4 1.45-.25 2.15-.9 2.4-2.4z',
  },
};

function layoutBody(type, text) {
  return type.wrap(text, BODY, W - 2 * PAD);
}

/** The height that fits every card's text, so a row of cards lines up. */
export function cardHeight(items) {
  const type = new Typesetter();
  const lines = Math.max(...items.map((item) => layoutBody(type, item.body).length));
  return BODY_TOP + (lines - 1) * BODY_LEADING + 22 + 24 + PAD;
}

export function card(T, item, index, height) {
  const type = new Typesetter();
  const H = height;
  const hue = T.accent[Math.min(index, T.accent.length - 1)][1];
  const defs = [
    `<clipPath id="shape"><path d="${roundRect(0, 0, W, H, 16)}"/></clipPath>`,
    linear('fill', [[0, T.cardTop], [1, T.cardBottom]], 0, 0, 0, H),
    linear('edge', [[0, T.edgeTop], [1, T.edgeBottom]], 0, 0, 0, H),
    linear('ink', T.accent, PAD, PAD, PAD + 42, PAD + 42),
  ];
  const out = [];

  // panel, with a glow of this card's hue in its top corner
  out.push(`<path d="${roundRect(0, 0, W, H, 16)}" fill="url(#fill)"/>`);
  const corner = glow('corner', 30, 18, 210, hue, T.id === 'dark' ? 0.22 : 0.16);
  defs.push(corner.def);
  out.push(`<g clip-path="url(#shape)"><g class="breathe">${corner.svg}</g></g>`);
  out.push(`<path d="${roundRect(0.5, 0.5, W - 1, H - 1, 15.5)}" stroke="url(#edge)"/>`);

  // icon tile
  const tile = { x: PAD, y: PAD, s: 42 };
  out.push(`<path d="${roundRect(tile.x, tile.y, tile.s, tile.s, 12)}" fill="${T.id === 'dark' ? '#0e1858' : '#eef1ff'}" stroke="url(#ink)" stroke-opacity="0.65"/>`);
  const icon = ICONS[item.icon];
  if (!icon) throw new Error(`Card "${item.title}": no icon called "${item.icon}" (there are ${Object.keys(ICONS).join(', ')})`);
  const k = 22 / 24;
  const at = `translate(${fmt(tile.x + (tile.s - 22) / 2)} ${fmt(tile.y + (tile.s - 22) / 2)}) scale(${fmt(k, 4)})`;
  out.push(
    `<g transform="${at}">` +
      (icon.faint ? `<path d="${icon.faint}" stroke="url(#inkIcon)" stroke-width="1.2" stroke-opacity="0.5" stroke-linecap="round"/>` : '') +
      `<path d="${icon.line}" stroke="url(#inkIcon)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path class="tw" d="${icon.twinkle}" fill="url(#inkIcon)"/></g>`,
  );
  // in the icon's own 24 x 24 space, so the gradient runs corner to corner across the glyph
  defs.push(linear('inkIcon', T.accent, 2, 2, 22, 22));

  // number, title, words
  out.push(type.line(String(index + 1).padStart(2, '0'), { x: W - PAD, y: PAD + 14, size: 11, weight: 600, tracking: 0.08, anchor: 'end', fill: T.faint }).svg);
  out.push(type.line(item.title, { x: PAD, y: 94, ...TITLE, fill: T.text }).svg);
  layoutBody(type, item.body).forEach((line, i) => {
    out.push(type.line(line, { x: PAD, y: BODY_TOP + i * BODY_LEADING, ...BODY, fill: T.muted }).svg);
  });

  // the tools, as chips along the bottom
  let cx = PAD;
  const cy = H - PAD - 22;
  for (const tool of item.tools) {
    const w = type.measure(tool, CHIP) + 18;
    out.push(`<path d="${roundRect(cx, cy, w, 22, 11)}" fill="${hue}" fill-opacity="${T.id === 'dark' ? 0.1 : 0.08}" stroke="${T.line}"/>`);
    out.push(type.line(tool, { x: cx + 9, y: cy + 14.8, ...CHIP, fill: T.muted }).svg);
    cx += w + 6;
  }
  if (cx - 6 > W - PAD) throw new Error(`Card "${item.title}": its tools don't fit on one line`);

  const delay = -index * 1.3;
  const motion =
    `.breathe{animation:breathe 7s ease-in-out ${fmt(delay)}s infinite}@keyframes breathe{0%,100%{opacity:1}50%{opacity:.55}}` +
    `.tw{animation:tw 3.2s ease-in-out ${fmt(delay)}s infinite}@keyframes tw{0%,100%{opacity:1}50%{opacity:.35}}`;

  return svgFile({ width: W, height: H, label: `${item.title}. ${item.body} Tools: ${item.tools.join(', ')}.`, defs: defs.join('') + type.defs(), motion, body: out.join('') });
}
