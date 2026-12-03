/**
 * The sign-off at the end of the README, as at the foot of the site: the planet's night side along
 * the bottom, its cities lit and its atmosphere catching the light, under the contact line.
 */
import { fmt, glow, linear, radial, random, roundRect, svgFile } from '../svg.mjs';
import { Typesetter } from '../type.mjs';
import { comet } from './section.mjs';

const W = 830;
const H = 230;
const PLANET = { x: 415, y: 1310, r: 1160 };

export function footer(T, { eyebrow, lead, accent, alt }) {
  const type = new Typesetter();
  const rnd = random(64);
  const { x, y, r } = PLANET;
  const defs = [`<clipPath id="frame"><path d="${roundRect(0, 0, W, H, 20)}"/></clipPath>`, `<clipPath id="planet"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>`];
  const out = [`<rect width="${W}" height="${H}" fill="${T.bg}"/>`];

  for (const [i, [cx, cy, rr, color, opacity]] of [
    [0, [180, 40, 260, T.nebulae[3][3], T.nebulae[3][4]]],
    [1, [640, 60, 280, T.nebulae[0][3], T.nebulae[0][4] * 0.8]],
    [2, [415, 170, 300, T.nebulae[2][3], T.nebulae[2][4] * 0.7]],
  ]) {
    const g = glow(`neb${i}`, cx, cy, rr, color, opacity);
    defs.push(g.def);
    out.push(g.svg);
  }

  // stars above the horizon, calmer behind the words
  const stars = { still: [], tw1: [], tw2: [] };
  for (let i = 0; i < 110; i++) {
    const sx = rnd() * W;
    const sy = rnd() * H;
    const group = ['still', 'tw1', 'tw2'][Math.floor(rnd() * 3)];
    let opacity = (0.25 + rnd() * 0.65) * T.starOpacity;
    const size = 0.35 + rnd() ** 3 * 1.05;
    if (Math.hypot(sx - x, sy - y) < r + 6) continue;
    if (Math.abs(sx - W / 2) < 250 && sy > 26 && sy < 116) opacity *= 0.35;
    stars[group].push(`<circle cx="${fmt(sx)}" cy="${fmt(sy)}" r="${fmt(size)}" fill="${T.stars[i % T.stars.length]}" fill-opacity="${fmt(opacity)}"/>`);
  }
  out.push(stars.still.join(''), `<g class="tw1">${stars.tw1.join('')}</g>`, `<g class="tw2">${stars.tw2.join('')}</g>`);

  // the planet: haze, night side, cities, lit limb
  defs.push(radial('haze', [[(r - 10) / (r + 46), T.haze, 0], [r / (r + 46), T.haze, T.hazeOpacity], [1, T.haze, 0]], x, y, r + 46));
  out.push(`<circle cx="${x}" cy="${y}" r="${r + 46}" fill="url(#haze)"/>`);
  defs.push(radial('night', T.night, x, y - r, 420));
  out.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="url(#night)"/>`);

  const cities = { tw1: [], tw2: [], still: [] };
  const clusters = [-17, -12.5, -8, -4.5, -1, 2.5, 6, 9.5, 13, 16.5].map((deg) => deg + (rnd() - 0.5) * 2);
  for (const deg of clusters) {
    const count = 6 + Math.floor(rnd() * 8);
    for (let i = 0; i < count; i++) {
      const a = ((deg + (rnd() - 0.5) * 2.6) * Math.PI) / 180;
      const depth = 4 + rnd() ** 1.6 * 46;
      const px = x + (r - depth) * Math.sin(a);
      const py = y - (r - depth) * Math.cos(a);
      if (py > H - 2) continue;
      const group = ['tw1', 'tw2', 'still', 'still'][Math.floor(rnd() * 4)];
      cities[group].push(`<circle cx="${fmt(px)}" cy="${fmt(py)}" r="${fmt(0.45 + rnd() * 0.85)}" fill-opacity="${fmt(0.35 + rnd() * 0.6)}"/>`);
    }
  }
  out.push(
    `<g clip-path="url(#planet)" fill="${T.cityLights}">${cities.still.join('')}<g class="tw1">${cities.tw1.join('')}</g><g class="tw2">${cities.tw2.join('')}</g></g>`,
  );

  defs.push(linear('limb', T.limb, 0, 0, W, 0));
  const limb = `<circle cx="${x}" cy="${y}" r="${r}" stroke="url(#limb)"`;
  out.push(`<g class="breathe">${limb} stroke-width="26" stroke-opacity="${T.id === 'dark' ? 0.07 : 0.06}"/>${limb} stroke-width="9" stroke-opacity="${T.id === 'dark' ? 0.22 : 0.18}"/></g>`);
  out.push(`${limb} stroke-width="2"/>`);

  // the words
  const label = { size: 14, weight: 600, tracking: 0.01 };
  const group = 32 + type.measure(eyebrow, label);
  const left = (W - group) / 2;
  const c = comet('comet', left, 44 - 4, T.cyan);
  defs.push(c.def);
  out.push(c.svg, type.line(eyebrow, { x: left + 32, y: 49, ...label, fill: { gradient: T.eyebrow } }).svg);
  out.push(type.runs([{ text: `${lead} `, fill: T.text }, { text: accent, fill: { gradient: T.accent } }], { x: W / 2, y: 98, anchor: 'middle', size: 32, weight: 700, tracking: -0.02 }).svg);

  defs.push(linear('frameEdge', [[0, T.edgeTop], [1, T.edgeBottom]], 0, 0, 0, H));
  const motion =
    '.tw1{animation:tw 3.8s ease-in-out infinite}.tw2{animation:tw 5.2s ease-in-out -2.2s infinite}@keyframes tw{0%,100%{opacity:1}50%{opacity:.3}}' +
    '.breathe{animation:breathe 8s ease-in-out infinite}@keyframes breathe{0%,100%{opacity:1}50%{opacity:.6}}';

  return svgFile({
    width: W,
    height: H,
    label: alt,
    defs: defs.join('') + type.defs(),
    motion,
    body: `<g clip-path="url(#frame)">${out.join('')}</g><path d="${roundRect(0.5, 0.5, W - 1, H - 1, 19.5)}" stroke="url(#frameEdge)"/>`,
  });
}
