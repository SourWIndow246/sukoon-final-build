import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const FONTS = join(__dirname, '../../node_modules/@expo-google-fonts/mukta');
const FILES = { semibold: '600SemiBold/Mukta_600SemiBold.ttf', bold: '700Bold/Mukta_700Bold.ttf' };

/**
 * How wide a word is in the app's own font, for a font size of 1. It adds up the widths the font file
 * gives its letters. Letters that join in Hindi come out a little too wide, never too narrow.
 */
export function textWidth(word: string, face: keyof typeof FILES): number {
  const font = readFileSync(join(FONTS, FILES[face]));
  const table = (tag: string) => {
    for (let at = 12; at < 12 + font.readUInt16BE(4) * 16; at += 16) {
      if (font.toString('latin1', at, at + 4) === tag) return font.readUInt32BE(at + 8);
    }
    throw new Error(`No ${tag} table in ${FILES[face]}`);
  };

  const cmap = table('cmap');
  const subtables = Array.from({ length: font.readUInt16BE(cmap + 2) }, (_, i) => cmap + font.readUInt32BE(cmap + 8 + i * 8));
  const map = subtables.find((at) => font.readUInt16BE(at) === 4);
  if (map === undefined) throw new Error('No character map of format 4');
  const segments = font.readUInt16BE(map + 6) / 2;
  const glyphOf = (letter: string) => {
    const code = letter.codePointAt(0)!;
    for (let i = 0; i < segments; i += 1) {
      if (code > font.readUInt16BE(map + 14 + i * 2)) continue;
      const startAt = map + 16 + segments * 2 + i * 2;
      const start = font.readUInt16BE(startAt);
      const rangeAt = startAt + segments * 4;
      const range = font.readUInt16BE(rangeAt);
      const glyph = code < start ? 0 : range === 0 ? code : font.readUInt16BE(rangeAt + range + (code - start) * 2);
      if (glyph !== 0) return (glyph + font.readUInt16BE(startAt + segments * 2)) % 0x10000;
      break;
    }
    throw new Error(`The font has no letter "${letter}"`);
  };

  const widths = table('hmtx');
  const last = font.readUInt16BE(table('hhea') + 34) - 1;
  const total = [...word].reduce((sum, letter) => sum + font.readUInt16BE(widths + 4 * Math.min(glyphOf(letter), last)), 0);
  return total / font.readUInt16BE(table('head') + 18);
}
