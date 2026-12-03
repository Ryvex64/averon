/**
 * README.md, written from the config. Every picture comes in a dark and a light file; <picture>
 * lets GitHub show the one that matches the reader's theme.
 */
import { esc } from './svg.mjs';

/** A themed picture from `assets` (a path from the README). Small ones (no `width`) show at their own size. */
function picture(assets, name, alt, width) {
  const size = width ? ` width="${width}"` : '';
  const file = (theme) => `${assets}/${name}-${theme}.svg`;
  return (
    '<picture>' +
    `<source media="(prefers-color-scheme: dark)" srcset="${file('dark')}">` +
    `<source media="(prefers-color-scheme: light)" srcset="${file('light')}">` +
    `<img src="${file('light')}"${size} alt="${esc(alt)}">` +
    '</picture>'
  );
}

const centred = (...lines) => ['<p align="center">', ...lines.map((l) => `  ${l}`), '</p>'].join('\n');

/**
 * The README. `assets` and `source` are the pictures' folder and the generator's, as paths from
 * the README itself.
 */
export function readme(config, { tiles, heroAlt, cardAlts, timelineAlt, assets, source }) {
  const { ABOUT, SECTIONS, BUILD, SKILLS, EXPERIENCE, LINKS } = config;
  const show = (name, alt, width) => picture(assets, name, alt, width);
  const heading = (key) => {
    const { eyebrow, lead, accent } = SECTIONS[key];
    return centred(show(`section-${key}`, `${eyebrow}: ${lead ? `${lead} ` : ''}${accent}`, 830));
  };
  const out = [];

  out.push(
    `<!--\n  This file is written by \`npm run build\` in ${source}. Don't edit it by hand: the words live\n  in ${source}/profile.config.mjs, the drawing code in ${source}/scripts/.\n-->`,
    centred(show('hero', heroAlt, 830)),
    centred(ABOUT.map(esc).join('<br>\n  ')),
    '<br>',
  );

  // what I build
  out.push(heading('build'), centred(...BUILD.map((item) => show(`card-${item.key}`, cardAlts[item.key], 270))), '<br>');

  // the skills, a labelled row of icons per field
  out.push(heading('skills'));
  for (const row of SKILLS) {
    const icons = row.icons.flatMap(([id, name], i) => {
      const src = tiles[id] ? `${assets}/tile-${id}.svg` : `https://skillicons.dev/icons?i=${id}`;
      const icon = `<img src="${src}" height="44" alt="${esc(name)}">`;
      return i === 0 ? [icon] : ['<img width="6" alt="">', icon];
    });
    out.push(centred(show(`label-${row.key}`, row.label), '<br>', ...icons));
  }
  out.push('<br>');

  // experience, once there is some
  if (EXPERIENCE.length > 0) {
    out.push(heading('experience'), centred(show('timeline', timelineAlt, 830)), '<br>');
  }

  // sign-off
  const { eyebrow, lead, accent } = config.FOOTER;
  out.push(centred(show('footer', `${eyebrow}. ${lead} ${accent}. The night side of the Earth glows along the horizon, as at the foot of my portfolio site.`, 830)));
  if (LINKS.length > 0) {
    out.push(centred(LINKS.map(({ label, href }) => `<a href="${esc(href)}">${esc(label)}</a>`).join(' &nbsp;·&nbsp; ')));
  }
  out.push(centred(`<sub>The pictures on this page are drawn by code, in <a href="${source}">${source}</a>.</sub>`));

  return `${out.join('\n\n')}\n`;
}
