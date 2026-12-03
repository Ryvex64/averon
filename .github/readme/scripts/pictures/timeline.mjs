/**
 * Experience, as the portfolio site's timeline draws it: a lit rail with a node for each role, the
 * role's icon, its years, title and place, and a line or two about it. All in one glass panel.
 */
import { fmt, glow, linear, roundRect, svgFile } from '../svg.mjs';
import { Typesetter } from '../type.mjs';

const W = 830;
const PAD = 32;
const RAIL_X = PAD + 14;
const TILE = 44;
const TEXT_X = RAIL_X + 26 + TILE + 18;
const TEXT_WIDTH = W - TEXT_X - PAD;
const SUMMARY = { size: 13, weight: 400 };
const LEADING = 20;
const GAP = 30;

/** The site's role icons (Lucide, ISC), on a 24 x 24 grid. */
const ICONS = {
  briefcase: 'M12 12h.01M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M22 13a18.15 18.15 0 0 1-20 0M4 6h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z',
  code: 'm18 16 4-4-4-4m-12 0-4 4 4 4m8.5-12-5 16',
  rocket:
    'M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2zM9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05',
};

export function timeline(T, roles) {
  const type = new Typesetter();
  const defs = [];
  const out = [];

  // lay the roles out first: each is as tall as its summary
  let y = PAD;
  const rows = roles.map((role) => {
    const lines = role.summary ? type.wrap(role.summary, SUMMARY, TEXT_WIDTH) : [];
    const row = { role, top: y, lines };
    y += 54 + lines.length * LEADING + GAP;
    return row;
  });
  const H = y - GAP + PAD;

  defs.push(
    `<clipPath id="shape"><path d="${roundRect(0, 0, W, H, 18)}"/></clipPath>`,
    linear('fill', [[0, T.cardTop], [1, T.cardBottom]], 0, 0, 0, H),
    linear('edge', [[0, T.edgeTop], [1, T.edgeBottom]], 0, 0, 0, H),
    linear('rail', T.accent, 0, rows[0].top, 0, rows.at(-1).top + 22),
    linear('ink', T.accent, 0, 0, 24, 24),
  );
  out.push(`<path d="${roundRect(0, 0, W, H, 18)}" fill="url(#fill)"/>`);
  const corner = glow('corner', 60, 30, 340, T.accent[2][1], T.id === 'dark' ? 0.18 : 0.12);
  defs.push(corner.def);
  out.push(`<g clip-path="url(#shape)">${corner.svg}</g>`);
  out.push(`<path d="${roundRect(0.5, 0.5, W - 1, H - 1, 17.5)}" stroke="url(#edge)"/>`);

  // the rail joins the nodes
  if (rows.length > 1) {
    out.push(`<path d="M${RAIL_X} ${rows[0].top + 22}V${rows.at(-1).top + 22}" stroke="url(#rail)" stroke-width="2" stroke-opacity="0.8"/>`);
  }

  rows.forEach(({ role, top, lines }, i) => {
    const cy = top + 22;
    // node on the rail, the newest lit
    const node = glow(`node${i}`, RAIL_X, cy, 16, T.cyan, i === 0 ? 0.55 : 0.3);
    defs.push(node.def);
    out.push(node.svg, `<circle cx="${RAIL_X}" cy="${cy}" r="6" fill="${T.id === 'dark' ? '#0b1449' : '#ffffff'}" stroke="url(#rail)" stroke-width="2"/>`);
    out.push(`<circle class="${i === 0 ? 'pulse' : ''}" cx="${RAIL_X}" cy="${cy}" r="2.4" fill="${T.cyan}"/>`);

    // the role's icon
    const tx = RAIL_X + 26;
    out.push(`<path d="${roundRect(tx, top, TILE, TILE, 12)}" fill="${T.id === 'dark' ? '#0e1858' : '#eef1ff'}" stroke="${T.line}"/>`);
    const icon = ICONS[role.icon] ?? ICONS.briefcase;
    out.push(
      `<g transform="translate(${fmt(tx + (TILE - 22) / 2)} ${fmt(top + (TILE - 22) / 2)}) scale(${fmt(22 / 24, 4)})">` +
        `<path d="${icon}" stroke="url(#ink)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g>`,
    );

    // years, title and place, summary
    out.push(type.line(role.years, { x: TEXT_X, y: top + 13, size: 12.5, weight: 600, tracking: 0.02, fill: { gradient: T.eyebrow } }).svg);
    const title = type.line(role.title, { x: TEXT_X, y: top + 37, size: 18, weight: 700, tracking: -0.01, fill: T.text });
    out.push(title.svg);
    if (role.place) {
      out.push(`<circle cx="${fmt(TEXT_X + title.width + 10)}" cy="${top + 31.5}" r="1.8" fill="${T.faint}"/>`);
      out.push(type.line(role.place, { x: TEXT_X + title.width + 20, y: top + 37, size: 14, weight: 500, fill: T.faint }).svg);
    }
    lines.forEach((line, j) => {
      out.push(type.line(line, { x: TEXT_X, y: top + 62 + j * LEADING, ...SUMMARY, fill: T.muted }).svg);
    });
  });

  const label = `Experience. ${roles.map((r) => `${r.years}: ${r.title}${r.place ? `, ${r.place}` : ''}.${r.summary ? ` ${r.summary}` : ''}`).join(' ')}`;
  const motion = '.pulse{animation:pulse 2.4s ease-in-out infinite;transform-box:fill-box;transform-origin:center}@keyframes pulse{0%,100%{opacity:1}50%{opacity:.35}}';
  return svgFile({ width: W, height: H, label, defs: defs.join('') + type.defs(), motion, body: out.join('') });
}
