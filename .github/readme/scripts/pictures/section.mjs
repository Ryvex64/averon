/**
 * A section heading, set like the site's section intros (components/ui/SectionIntro): a comet and
 * a small gradient label, then a heading whose last words carry the accent gradient.
 */
import { fmt, linear, svgFile } from '../svg.mjs';
import { Typesetter } from '../type.mjs';

const W = 830;
const H = 104;

/** The site's comet (SectionIntro's Comet), 22 x 8, at (x, y). */
export function comet(id, x, y, color) {
  return {
    def: `<linearGradient id="${id}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${color}" stop-opacity="0"/><stop offset="1" stop-color="${color}"/></linearGradient>`,
    svg:
      `<g transform="translate(${fmt(x)} ${fmt(y)})"><path d="M0 3.4 15 3.1v1.8L0 4.6z" fill="url(#${id})"/>` +
      `<circle cx="17.5" cy="4" r="3" fill="${color}"/><circle cx="17.1" cy="3.6" r="1.1" fill="#d9fbff"/></g>`,
  };
}

/** A small label naming a row of icons: the comet and the gradient eyebrow, sized to the words. */
export function rowLabel(T, text) {
  const type = new Typesetter();
  const style = { size: 13, weight: 600, tracking: 0.04 };
  const width = Math.ceil(22 + 9 + type.measure(text, style) + 2);
  const height = 22;
  const c = comet('comet', 0, height / 2 - 4, T.cyan);
  const words = type.line(text, { x: 31, y: height / 2 + 4.6, ...style, fill: { gradient: T.eyebrow } });
  return svgFile({ width, height, label: text, defs: c.def + type.defs(), body: c.svg + words.svg });
}

export function sectionHeading(T, { eyebrow, lead, accent, alt }) {
  const type = new Typesetter();
  const label = { size: 14, weight: 600, tracking: 0.01 };
  const labelWidth = type.measure(eyebrow, label);
  const group = 22 + 10 + labelWidth;
  const left = (W - group) / 2;
  const middle = 30;
  const c = comet('comet', left, middle - 4, T.cyan);

  // hairlines that fade out towards the edges
  const gap = 18;
  const defs = [
    c.def,
    linear('lineL', [[0, T.line, 0], [1, T.line, 1]], 60, 0, left - gap, 0),
    linear('lineR', [[0, T.line, 1], [1, T.line, 0]], left + group + gap, 0, W - 60, 0),
  ];
  const lines =
    `<path d="M60 ${middle}H${fmt(left - gap)}" stroke="url(#lineL)"/>` +
    `<path d="M${fmt(left + group + gap)} ${middle}H${W - 60}" stroke="url(#lineR)"/>`;

  const eyebrowText = type.line(eyebrow, { x: left + 32, y: middle + 5, ...label, fill: { gradient: T.eyebrow } });
  const pieces = [lead && { text: `${lead} `, fill: T.text }, { text: accent, fill: { gradient: T.accent } }].filter(Boolean);
  const heading = type.runs(pieces, { x: W / 2, y: 84, anchor: 'middle', size: 34, weight: 700, tracking: -0.02 });

  return svgFile({
    width: W,
    height: H,
    label: alt ?? `${eyebrow}: ${lead ? `${lead} ` : ''}${accent}`,
    defs: defs.join('') + type.defs(),
    body: lines + c.svg + eyebrowText.svg + heading.svg,
  });
}
