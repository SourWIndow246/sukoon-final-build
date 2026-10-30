// WCAG 2.x contrast ratio between two sRGB hex colours.
// https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio

function parseHex(value: string): [number, number, number] {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if (!match) throw new Error(`Invalid hex colour: "${value}" (expected #RGB or #RRGGBB)`);
  const digits =
    match[1].length === 3
      ? match[1]
          .split('')
          .map((d) => d + d)
          .join('')
      : match[1];
  return [
    parseInt(digits.slice(0, 2), 16),
    parseInt(digits.slice(2, 4), 16),
    parseInt(digits.slice(4, 6), 16),
  ];
}

function linearChannel(channel: number): number {
  const s = channel / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex);
  return 0.2126 * linearChannel(r) + 0.7152 * linearChannel(g) + 0.0722 * linearChannel(b);
}

/** Contrast ratio from 1 (identical) to 21 (black on white). Argument order does not matter. */
export function contrastRatio(fg: string, bg: string): number {
  const a = relativeLuminance(fg);
  const b = relativeLuminance(bg);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * `fg` laid over `bg` at `amount` (0 to 1) as one solid colour, `#RRGGBB`. Used for a soft wash of
 * a palette colour, whose contrast with text can then be checked like any other pair.
 */
export function blendHex(fg: string, bg: string, amount: number): string {
  if (!(amount >= 0 && amount <= 1)) throw new Error(`Invalid blend amount: ${amount} (expected 0 to 1)`);
  const front = parseHex(fg);
  const back = parseHex(bg);
  const channels = front.map((value, i) => Math.round(value * amount + back[i] * (1 - amount)));
  return `#${channels.map((value) => value.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}
