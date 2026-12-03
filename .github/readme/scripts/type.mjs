/**
 * Text as outlines. A picture shown through an <img> can't load web fonts, and a reader's own fonts
 * would change every width, so all text is drawn as Inter's glyph outlines: each glyph once in
 * <defs>, then placed with <use>. Kerning and tracking follow the site's CSS.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';
import { gposKerning, woffTables } from './kerning.mjs';
import { fmt } from './svg.mjs';

const FONT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', '@fontsource', 'inter', 'files');
const WEIGHTS = [400, 500, 600, 700, 800];

const fonts = new Map(
  WEIGHTS.map((weight) => {
    const file = fs.readFileSync(path.join(FONT_DIR, `inter-latin-${weight}-normal.woff`));
    const font = opentype.parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
    return [weight, { font, kern: gposKerning(woffTables(file).get('GPOS')) }];
  }),
);

/**
 * A glyph's outline in font units, y pointing down, as compact relative path data. Points are
 * rounded before the steps between them are taken, so rounding can't add up along a contour, and
 * segments that go nowhere are left out (they only add bytes, and degenerate geometry).
 */
function outline(glyph) {
  let d = '';
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  // a space only where two numbers would otherwise run together
  const put = (n) => {
    const s = String(n);
    d += /\d$/.test(d) && s[0] !== '-' ? ` ${s}` : s;
  };
  // control points and end points are all relative to the segment's start, as SVG wants
  const step = (px, py) => {
    put(Math.round(px) - x);
    put(Math.round(py) - y);
  };
  const to = (px, py) => {
    x = Math.round(px);
    y = Math.round(py);
  };
  const here = (px, py) => Math.round(px) === x && Math.round(py) === y;
  for (const c of glyph.getPath(0, 0, glyph.path.unitsPerEm || 2048).commands) {
    if ((c.type === 'L' && here(c.x, c.y)) || (c.type === 'Q' && here(c.x1, c.y1) && here(c.x, c.y))) continue;
    if (c.type === 'M') {
      d += 'M';
      put(Math.round(c.x));
      put(Math.round(c.y));
      to(c.x, c.y);
      [startX, startY] = [x, y];
    } else if (c.type === 'L') {
      d += 'l';
      step(c.x, c.y);
      to(c.x, c.y);
    } else if (c.type === 'Q') {
      d += 'q';
      step(c.x1, c.y1);
      step(c.x, c.y);
      to(c.x, c.y);
    } else if (c.type === 'C') {
      d += 'c';
      step(c.x1, c.y1);
      step(c.x2, c.y2);
      step(c.x, c.y);
      to(c.x, c.y);
    } else if (c.type === 'Z') {
      d += 'z';
      [x, y] = [startX, startY];
    }
  }
  return d;
}

/**
 * Typesetting for one SVG file: collects the glyphs it uses, so `defs()` can emit each one once.
 * Sizes are CSS pixels; `tracking` is letter-spacing in em, as in the site's CSS.
 */
export class Typesetter {
  #glyphs = new Map();
  #masks = [];

  /** Glyphs and advances (kerning and tracking applied) for a line of text. */
  #layout(text, { size, weight = 400, tracking = 0 }) {
    const entry = fonts.get(weight);
    if (!entry) throw new Error(`No Inter ${weight} loaded`);
    const { font, kern } = entry;
    const scale = size / font.unitsPerEm;
    const glyphs = font.stringToGlyphs(text);
    const placed = [];
    let x = 0;
    glyphs.forEach((glyph, i) => {
      placed.push({ glyph, x });
      x += glyph.advanceWidth * scale + tracking * size;
      if (i < glyphs.length - 1) x += kern(glyph.index, glyphs[i + 1].index) * scale;
    });
    // letter-spacing adds space after every glyph; the run's visible width ends at the last glyph
    return { font, scale, placed, width: Math.max(0, x - tracking * size) };
  }

  /** Width of a line of text in CSS pixels. */
  measure(text, style) {
    return this.#layout(text, style).width;
  }

  /**
   * Splits text into lines no wider than `maxWidth`. A last line of one lone word takes the word
   * before it along, when that still fits, so paragraphs don't end on an orphan.
   */
  wrap(text, style, maxWidth) {
    const lines = [];
    let line = '';
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && this.measure(next, style) > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);

    if (lines.length > 1 && !lines.at(-1).includes(' ')) {
      const before = lines.at(-2).split(' ');
      const joined = `${before.at(-1)} ${lines.at(-1)}`;
      if (before.length >= 3 && this.measure(joined, style) <= maxWidth) {
        lines.splice(-2, 2, before.slice(0, -1).join(' '), joined);
      }
    }
    return lines;
  }

  /**
   * One line of text as <use> elements. `anchor` is start, middle or end. `fill` is a colour or
   * `{ gradient: [[offset, colour], ...] }`, drawn across the line's own width as the site's
   * background-clip text does. `stroke` adds an outline under the fill (`{ color, width, opacity }`).
   * `typing(i)`, when given, is the second at which glyph `i` appears: each glyph gets the class
   * `typed` and that delay, for the picture's CSS to animate.
   * Returns the markup, the line's box and each glyph's left and right edge (spaces included).
   */
  line(text, { x, y, size, weight = 400, tracking = 0, anchor = 'start', fill = '#fff', opacity, stroke, className, typing }) {
    const { scale, placed, width } = this.#layout(text, { size, weight, tracking });
    const left = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x;
    const glyphs = placed.map(({ glyph, x: gx }) => ({ left: left + gx, right: left + gx + glyph.advanceWidth * scale }));
    const uses = placed
      .map((p, i) => ({ ...p, i }))
      .filter(({ glyph }) => glyph.path.commands.length > 0)
      .map(({ glyph, x: gx, i }) => {
        const id = `g${weight}-${glyph.index}`;
        if (!this.#glyphs.has(id)) this.#glyphs.set(id, outline(glyph));
        const typed = typing ? ` class="typed" style="animation-delay:${fmt(typing(i), 3)}s"` : '';
        return `<use href="#${id}"${typed} transform="translate(${fmt(left + gx)} ${fmt(y)}) scale(${fmt(scale, 5)})"/>`;
      })
      .join('');
    const box = { x: left, y: y - size * 0.92, width, height: size * 1.16 };
    const attrs = [className && `class="${className}"`, opacity !== undefined && `opacity="${fmt(opacity, 3)}"`].filter(Boolean).join(' ');
    const open = attrs ? `<g ${attrs}>` : '<g>';

    let under = '';
    if (stroke) {
      const sw = stroke.width / scale;
      under = `<g fill="none" stroke="${stroke.color}" stroke-width="${fmt(sw)}" stroke-linejoin="round"${
        stroke.opacity !== undefined ? ` stroke-opacity="${fmt(stroke.opacity, 3)}"` : ''
      }>${uses}</g>`;
    }

    if (typeof fill === 'object' && fill.gradient) {
      // A gradient can't span <use>d glyphs (each has its own transform), so paint a box with it
      // and mask the box with the glyphs. A mask, not a clip path: a mask is filled like any
      // shape, while Chrome merges clip paths geometrically and can fill a glyph's counters.
      const n = this.#masks.length;
      const pad = size * 0.1;
      const area = `x="${fmt(box.x - pad)}" y="${fmt(box.y - pad)}" width="${fmt(width + 2 * pad)}" height="${fmt(box.height + 2 * pad)}"`;
      this.#masks.push(
        `<mask id="m${n}" maskUnits="userSpaceOnUse" ${area}><g fill="#fff">${uses}</g></mask>` +
          `<linearGradient id="mg${n}" gradientUnits="userSpaceOnUse" x1="${fmt(left)}" y1="0" x2="${fmt(left + width)}" y2="0">${fill.gradient
            .map(([offset, color]) => `<stop offset="${fmt(offset, 3)}" stop-color="${color}"/>`)
            .join('')}</linearGradient>`,
      );
      const rect = `<rect ${area} fill="url(#mg${n})" mask="url(#m${n})"/>`;
      return { svg: `${open}${under}${rect}</g>`, box, width, glyphs };
    }
    return { svg: `${open}${under}<g fill="${fill}">${uses}</g></g>`, box, width, glyphs };
  }

  /**
   * A run of differently styled pieces on one baseline, e.g. a heading whose last words carry the
   * accent gradient. Each piece is `{ text, ...style }`; shared style comes from `base`.
   * `typing(i)` counts glyphs across the whole run.
   */
  runs(pieces, { x, y, anchor = 'start', typing, ...base }) {
    const styled = pieces.map((piece) => ({ ...base, ...piece }));
    const widths = styled.map((piece) => this.measure(piece.text, piece));
    const total = widths.reduce((a, b) => a + b, 0);
    let at = anchor === 'middle' ? x - total / 2 : anchor === 'end' ? x - total : x;
    let first = 0;
    const glyphs = [];
    const parts = styled.map((piece, i) => {
      const offset = first;
      const part = this.line(piece.text, { ...piece, x: at, y, anchor: 'start', typing: typing && ((j) => typing(offset + j)) });
      at += widths[i];
      first += part.glyphs.length;
      glyphs.push(...part.glyphs);
      return part.svg;
    });
    return { svg: parts.join(''), width: total, glyphs };
  }

  /** <defs> content for every glyph and gradient mask used so far. */
  defs() {
    return [...this.#glyphs].map(([id, d]) => `<path id="${id}" d="${d}"/>`).join('') + this.#masks.join('');
  }
}
