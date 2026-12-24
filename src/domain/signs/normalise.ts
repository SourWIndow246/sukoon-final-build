/** Characters that take no space: zero-width space, non-joiner, joiner, and the byte-order mark. */
const ZERO_WIDTH = /[\u200B-\u200D\uFEFF]/g;
/** What phone keyboards type in place of a plain apostrophe: curly, reversed, modifier letter, fullwidth. */
const APOSTROPHES = /[\u2018\u2019\u201B\u02BC\uFF07]/g;

/** Unicode NFC, or the text as it is on a JavaScript engine that cannot normalise. */
function composed(text: string): string {
  try {
    return text.normalize('NFC');
  } catch {
    return text;
  }
}

/**
 * The text as the emergency and caution rules expect it: zero-width characters removed, Unicode
 * composed (NFC), curly apostrophes made plain, every run of white space one space, lower case.
 */
export function normaliseForMatching(text: string): string {
  return composed(text.replace(ZERO_WIDTH, ''))
    .replace(APOSTROPHES, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** The same, with the figures of Hindi keyboards (१०१) as plain ones, for rules that read numbers. */
export const withPlainFigures = (text: string): string =>
  normaliseForMatching(text).replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966));
