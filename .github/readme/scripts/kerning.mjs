/**
 * Pair kerning straight from a font's GPOS table.
 *
 * opentype.js reads glyph outlines well but skips GPOS extension lookups (type 9), and Inter keeps
 * most of its kerning in one. So this reads the 'kern' feature's pair adjustments itself, following
 * extension lookups, from the font's decompressed tables.
 */
import { inflateSync } from 'node:zlib';

/** The tables of a WOFF 1.0 file, decompressed, keyed by tag ('GPOS', 'glyf', ...). */
export function woffTables(file) {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (view.getUint32(0) !== 0x774f4646) throw new Error('Not a WOFF 1.0 file');
  const tables = new Map();
  for (let i = 0; i < view.getUint16(12); i++) {
    const entry = 44 + i * 20;
    const tag = String.fromCharCode(...file.subarray(entry, entry + 4));
    const offset = view.getUint32(entry + 4);
    const stored = view.getUint32(entry + 8);
    const size = view.getUint32(entry + 12);
    const data = file.subarray(offset, offset + stored);
    tables.set(tag, stored < size ? inflateSync(data) : data);
  }
  return tables;
}

/** Bytes before the XAdvance field of a value record, and the record's size, for a value format. */
const bits = (n) => n.toString(2).replace(/0/g, '').length;
const advanceAt = (format) => (format & 0x4 ? 2 * bits(format & 0x3) : -1);
const recordSize = (format) => 2 * bits(format & 0xff);

/**
 * Returns `kern(left, right)`: the horizontal adjustment, in font units, between two glyph ids, as
 * the font's 'kern' feature defines it (summed over its lookups, first matching subtable each).
 */
export function gposKerning(gpos) {
  const view = new DataView(gpos.buffer, gpos.byteOffset, gpos.byteLength);
  const u16 = (at) => view.getUint16(at);
  const i16 = (at) => view.getInt16(at);

  // The lookups any 'kern' feature uses, in lookup-list order (the order they apply in)
  const featureList = u16(6);
  const lookupList = u16(8);
  const used = new Set();
  for (let i = 0; i < u16(featureList); i++) {
    const record = featureList + 2 + i * 6;
    if (String.fromCharCode(...gpos.subarray(record, record + 4)) !== 'kern') continue;
    const feature = featureList + u16(record + 4);
    for (let j = 0; j < u16(feature + 2); j++) used.add(u16(feature + 4 + j * 2));
  }

  const coverageIndex = (table, glyph) => {
    if (u16(table) === 1) {
      for (let i = 0; i < u16(table + 2); i++) if (u16(table + 4 + i * 2) === glyph) return i;
    } else {
      for (let i = 0; i < u16(table + 2); i++) {
        const range = table + 4 + i * 6;
        if (glyph >= u16(range) && glyph <= u16(range + 2)) return u16(range + 4) + glyph - u16(range);
      }
    }
    return -1;
  };
  const classOf = (table, glyph) => {
    if (u16(table) === 1) {
      const first = u16(table + 2);
      return glyph >= first && glyph < first + u16(table + 4) ? u16(table + 6 + (glyph - first) * 2) : 0;
    }
    for (let i = 0; i < u16(table + 2); i++) {
      const range = table + 4 + i * 6;
      if (glyph >= u16(range) && glyph <= u16(range + 2)) return u16(range + 4);
    }
    return 0;
  };

  // Pair-adjustment subtables (unwrapped from extensions), grouped by lookup
  const lookups = [...used]
    .sort((a, b) => a - b)
    .map((index) => {
      const lookup = lookupList + u16(lookupList + 2 + index * 2);
      const type = u16(lookup);
      const subtables = [];
      for (let i = 0; i < u16(lookup + 4); i++) {
        let table = lookup + u16(lookup + 6 + i * 2);
        let tableType = type;
        if (type === 9) {
          tableType = u16(table + 2);
          table += view.getUint32(table + 4);
        }
        if (tableType === 2) subtables.push(table);
      }
      return subtables;
    });

  /** The first subtable's adjustment for the pair, or null when no subtable covers it. */
  const pairValue = (table, left, right) => {
    const covered = coverageIndex(table + u16(table + 2), left);
    if (covered < 0) return null;
    const format1 = u16(table + 4);
    const size = recordSize(format1) + recordSize(u16(table + 6));
    const at = advanceAt(format1);
    if (u16(table) === 1) {
      const set = table + u16(table + 10 + covered * 2);
      for (let i = 0; i < u16(set); i++) {
        const record = set + 2 + i * (2 + size);
        if (u16(record) === right) return at < 0 ? 0 : i16(record + 2 + at);
      }
      return null;
    }
    const class1 = classOf(table + u16(table + 8), left);
    const class2 = classOf(table + u16(table + 10), right);
    const record = table + 16 + (class1 * u16(table + 14) + class2) * size;
    return at < 0 ? 0 : i16(record + at);
  };

  return (left, right) => {
    let total = 0;
    for (const subtables of lookups) {
      for (const table of subtables) {
        const value = pairValue(table, left, right);
        if (value !== null) {
          total += value;
          break;
        }
      }
    }
    return total;
  };
}
