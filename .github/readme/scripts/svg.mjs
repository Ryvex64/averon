/** Small helpers for writing SVG by hand. */

/** A number for markup: at most `places` decimals, no trailing zeros, never "-0". */
export function fmt(n, places = 2) {
  const s = Number(n)
    .toFixed(places)
    .replace(/(\.\d*?)0+$/, '$1')
    .replace(/\.$/, '');
  return s === '-0' ? '0' : s;
}

/** Text made safe for markup and for double-quoted attributes (apostrophes can stay as they are). */
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Seeded random numbers in [0, 1), so every build draws the same stars. */
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Gradient stops from `[offset, colour, opacity?]` triples. */
export const stops = (list) =>
  list.map(([offset, color, opacity]) => `<stop offset="${fmt(offset, 3)}" stop-color="${color}"${opacity === undefined ? '' : ` stop-opacity="${fmt(opacity, 3)}"`}/>`).join('');

/** A linear gradient in user space (pixel coordinates). */
export const linear = (id, list, x1, y1, x2, y2) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${fmt(x1)}" y1="${fmt(y1)}" x2="${fmt(x2)}" y2="${fmt(y2)}">${stops(list)}</linearGradient>`;

/** A radial gradient in user space. */
export const radial = (id, list, cx, cy, r) =>
  `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(r)}">${stops(list)}</radialGradient>`;

/** A soft round glow: a circle filled with a radial gradient that fades to nothing. */
export function glow(id, cx, cy, r, color, opacity) {
  return {
    def: radial(id, [[0, color, opacity], [0.55, color, opacity * 0.35], [1, color, 0]], cx, cy, r),
    svg: `<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(r)}" fill="url(#${id})"/>`,
  };
}

/** Rounded rectangle path data. */
export const roundRect = (x, y, w, h, r) =>
  `M${fmt(x + r)} ${fmt(y)}h${fmt(w - 2 * r)}a${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(r)} ${fmt(r)}v${fmt(h - 2 * r)}a${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(-r)} ${fmt(r)}h${fmt(-(w - 2 * r))}a${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(-r)} ${fmt(-r)}v${fmt(-(h - 2 * r))}a${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(r)} ${fmt(-r)}z`;

/**
 * A whole SVG file. `motion` is CSS that animates; it only runs for readers who haven't asked
 * their system for reduced motion. Text is outlined, so `label` is what screen readers get.
 * `size` is the default display size, when it differs from the drawing's own.
 */
export function svgFile({ width, height, size = [width, height], label, defs = '', motion = '', body }) {
  const style = motion ? `<style>@media (prefers-reduced-motion: no-preference){${motion}}</style>` : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${fmt(width)} ${fmt(height)}" width="${fmt(size[0])}" height="${fmt(size[1])}" fill="none" role="img" aria-label="${esc(label)}">` +
    `<title>${esc(label)}</title>${style}${defs ? `<defs>${defs}</defs>` : ''}${body}</svg>\n`
  );
}
