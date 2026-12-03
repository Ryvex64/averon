/**
 * `npm run build` (in .github/readme): draws the pictures into assets/, each in a dark and a light
 * version, and writes the README.md at the top of the repository, all from profile.config.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as config from '../profile.config.mjs';
import { card, cardHeight } from './pictures/card.mjs';
import { footer } from './pictures/footer.mjs';
import { hero } from './pictures/hero.mjs';
import { rowLabel, sectionHeading } from './pictures/section.mjs';
import { tile } from './pictures/tile.mjs';
import { timeline } from './pictures/timeline.mjs';
import { readme } from './readme.mjs';
import { THEMES } from './theme.mjs';
import { TILES } from './tiles.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = path.join(ROOT, 'assets');
// the README sits at the top of the repository and finds the pictures from there
const README = path.join(ROOT, '..', '..', 'README.md');
const fromReadme = (to) => path.relative(path.dirname(README), to).split(path.sep).join('/');
fs.rmSync(ASSETS, { recursive: true, force: true });
fs.mkdirSync(ASSETS, { recursive: true });

let total = 0;
function write(name, svg) {
  fs.writeFileSync(path.join(ASSETS, name), svg);
  const kb = Buffer.byteLength(svg) / 1024;
  total += kb;
  console.log(`${name.padEnd(30)} ${kb.toFixed(1).padStart(6)} KB`);
}

// alt text, from the same words as the pictures
const titleCase = (s) => s.toLowerCase().replace(/(^|\s)(\S)/g, (_, space, c) => space + c.toUpperCase());
const { HERO, BUILD, SKILLS, EXPERIENCE, SECTIONS, FOOTER } = config;
const heroAlt =
  `${titleCase(HERO.hello)}. ${HERO.title.map((line) => line.map((piece) => piece.text).join('')).join(' ')} ` +
  `${HERO.roles.join(', ')}. ${HERO.lead} A holographic AI cube floats in orbit rings above a networked Earth, as on my portfolio site.`;
const cardAlts = Object.fromEntries(BUILD.map((item) => [item.key, `${item.title}. ${item.body} Tools: ${item.tools.join(', ')}.`]));

const height = cardHeight(BUILD);
let timelineAlt = '';
for (const theme of Object.values(THEMES)) {
  write(`hero-${theme.id}.svg`, hero(theme, { ...HERO, alt: heroAlt }));
  for (const [key, section] of Object.entries(SECTIONS)) {
    if (key === 'experience' && EXPERIENCE.length === 0) continue;
    write(`section-${key}-${theme.id}.svg`, sectionHeading(theme, section));
  }
  BUILD.forEach((item, i) => write(`card-${item.key}-${theme.id}.svg`, card(theme, item, i, height)));
  for (const row of SKILLS) write(`label-${row.key}-${theme.id}.svg`, rowLabel(theme, row.label));
  if (EXPERIENCE.length > 0) {
    const svg = timeline(theme, EXPERIENCE);
    timelineAlt = svg.match(/aria-label="([^"]*)"/)[1].replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    write(`timeline-${theme.id}.svg`, svg);
  }
  write(`footer-${theme.id}.svg`, footer(theme, { ...FOOTER, alt: `${FOOTER.eyebrow}. ${FOOTER.lead} ${FOOTER.accent}.` }));
}

// tiles for the logos skillicons.dev doesn't have, as the skill rows use them
const used = new Set(SKILLS.flatMap((row) => row.icons.map(([id]) => id)));
for (const [key, logo] of Object.entries(TILES)) {
  if (used.has(key)) write(`tile-${key}.svg`, tile(logo));
}
console.log(`${'pictures'.padEnd(30)} ${total.toFixed(1).padStart(6)} KB`);

fs.writeFileSync(
  README,
  readme(config, { tiles: TILES, heroAlt, cardAlts, timelineAlt, assets: fromReadme(ASSETS), source: fromReadme(ROOT) }),
);
console.log(`README.md written to ${path.relative(process.cwd(), README) || 'README.md'}`);
