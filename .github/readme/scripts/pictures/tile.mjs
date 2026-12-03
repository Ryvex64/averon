/**
 * A technology tile in skillicons.dev's style (a 256 x 256 card, corner radius 60), for a logo
 * skillicons doesn't have. The README's row of skill icons uses it beside theirs.
 */
import { fmt, svgFile } from '../svg.mjs';

/**
 * `logo` is `{ name, color, path, viewBox: [x, y, size] }`: the logo's square, in its own units.
 * It fills 150 of the tile's 256 units, as skillicons' own logos about do; `fit` overrides that,
 * for a wide wordmark that would read too small.
 */
export function tile({ name, color, path, viewBox: [vx, vy, size], fit = 150 }) {
  const k = fit / size;
  const body =
    '<rect width="256" height="256" rx="60" fill="#242938"/>' +
    `<g transform="translate(${fmt(128 - (vx + size / 2) * k)} ${fmt(128 - (vy + size / 2) * k)}) scale(${fmt(k, 4)})"><path fill="${color}" d="${path}"/></g>`;
  return svgFile({ width: 256, height: 256, size: [48, 48], label: name, body });
}
