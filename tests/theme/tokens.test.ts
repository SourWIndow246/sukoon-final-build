import { blendHex, contrastRatio } from '../../src/domain/contrast';
import { tokens, type Palette } from '../../src/theme/tokens';

const MIN_CONTRAST = 4.5;
const MIN_GRAPHIC_CONTRAST = 3;

const darkSpec = {
  bg: '#0F1A16',
  surface: '#15261F',
  raised: '#1B3128',
  hero: '#1C4C38',
  line: '#2A4339',
  text: '#EEF5F0',
  textMuted: '#B5C8BD',
  accent: '#9EDDBB',
  primary: '#2E7D5F',
  onPrimary: '#FFFFFF',
  onHero: '#EEF5F0',
  glow: '#F2A33A',
  green: '#4CC38A',
  yellow: '#E8B84A',
  red: '#E0625A',
};

const lightSpec = {
  bg: '#F9FAF6',
  surface: '#FFFFFF',
  raised: '#EAF2E6',
  hero: '#1E604B',
  line: '#E0E6DE',
  text: '#213D35',
  textMuted: '#596A60',
  accent: '#0B5D4B',
  primary: '#0B5D4B',
  onPrimary: '#FFFFFF',
  onHero: '#FFFFFF',
  glow: '#F2A33A',
  green: '#0F6E56',
  yellow: '#B07A12',
  red: '#A32D2D',
};

describe('contrastRatio', () => {
  it('is 21 for white on black', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 1);
  });

  it('is 1 for identical colours', () => {
    expect(contrastRatio('#336699', '#336699')).toBeCloseTo(1, 5);
  });

  it('is about 4.48 for #777777 on white', () => {
    expect(Math.abs(contrastRatio('#777777', '#FFFFFF') - 4.48)).toBeLessThan(0.01);
  });

  it('does not depend on argument order', () => {
    expect(contrastRatio('#0F1A16', '#EEF5F0')).toBeCloseTo(contrastRatio('#EEF5F0', '#0F1A16'), 10);
  });

  it('accepts three-digit hex and lowercase', () => {
    expect(contrastRatio('#fff', '#000')).toBeCloseTo(21, 1);
  });

  it('throws on a value that is not a hex colour', () => {
    expect(() => contrastRatio('red', '#FFFFFF')).toThrow(/hex/i);
  });
});

describe('blendHex', () => {
  it('is the foreground at 1 and the background at 0', () => {
    expect(blendHex('#336699', '#FFFFFF', 1)).toBe('#336699');
    expect(blendHex('#336699', '#FFFFFF', 0)).toBe('#FFFFFF');
  });

  it('mixes each channel in proportion, as a six-digit upper-case hex', () => {
    // Half of white over black is mid grey: 127.5 rounds up to 128 (0x80).
    expect(blendHex('#FFFFFF', '#000000', 0.5)).toBe('#808080');
    // Red over white at 25%: red channel stays 255, green and blue fall to 75% of 255 (191 = 0xBF).
    expect(blendHex('#FF0000', '#FFFFFF', 0.25)).toBe('#FFBFBF');
  });

  it('accepts three-digit hex', () => {
    expect(blendHex('#f00', '#fff', 0.25)).toBe('#FFBFBF');
  });

  it('throws on a value that is not a hex colour, or an amount outside 0 to 1', () => {
    expect(() => blendHex('red', '#FFFFFF', 0.5)).toThrow(/hex/i);
    expect(() => blendHex('#FF0000', '#FFFFFF', 1.5)).toThrow(/amount/i);
    expect(() => blendHex('#FF0000', '#FFFFFF', -0.1)).toThrow(/amount/i);
  });
});

describe.each([
  ['dark', darkSpec],
  ['light', lightSpec],
] as const)('%s palette', (mode, spec) => {
  const palette: Palette = tokens.color[mode];

  it('has exactly the agreed keys', () => {
    expect(Object.keys(palette).sort()).toEqual(Object.keys(spec).sort());
  });

  it('matches the spec values', () => {
    expect(palette).toEqual(spec);
  });

  it.each([
    ['text', 'bg'],
    ['text', 'surface'],
    ['text', 'raised'],
    ['onHero', 'hero'],
    ['onPrimary', 'primary'],
    ['textMuted', 'bg'],
    ['textMuted', 'surface'],
    // Chips and cards sit on `raised`, and secondary buttons and links use `accent` as text.
    ['textMuted', 'raised'],
    ['accent', 'bg'],
    ['accent', 'surface'],
    ['accent', 'raised'],
  ] as const)('%s on %s is at least 4.5:1', (fg, bg) => {
    expect(contrastRatio(palette[fg], palette[bg])).toBeGreaterThanOrEqual(MIN_CONTRAST);
  });

  // The lamps are shapes, not text, so WCAG asks for 3:1 against what they sit on.
  it.each([
    ['green', 'bg'],
    ['green', 'surface'],
    ['yellow', 'bg'],
    ['yellow', 'surface'],
    ['red', 'bg'],
    ['red', 'surface'],
  ] as const)('lamp %s on %s is at least 3:1', (fg, bg) => {
    expect(contrastRatio(palette[fg], palette[bg])).toBeGreaterThanOrEqual(MIN_GRAPHIC_CONTRAST);
  });
});

describe('non-colour tokens', () => {
  it('uses the spec radius, spacing, touch and motion values', () => {
    expect(tokens.radius).toEqual({ sm: 12, md: 18, lg: 24 });
    expect(tokens.space).toEqual([4, 8, 12, 16, 24, 32]);
    expect(tokens.touch).toBe(48);
    expect(tokens.motion).toMatchObject({ fast: 150, base: 250, slow: 450, meter: 1200 });
  });

  it('has border widths, a disabled opacity and the other shared motion values', () => {
    expect(tokens.border).toEqual({ hair: 1, strong: 2 });
    expect(tokens.opacity).toEqual({ disabled: 0.45, hidden: 0, scrim: 0.6, tint: 0.2 });
    expect(tokens.motion.pressScale).toBe(0.97);
    expect(tokens.motion.toast).toBe(5000);
  });

  it('staggers tiles that arrive together by 60 ms each', () => {
    expect(tokens.motion.stagger).toBe(60);
  });

  it('keeps the disabled look visible enough to read', () => {
    expect(tokens.opacity.disabled).toBeGreaterThan(0.3);
    expect(tokens.opacity.disabled).toBeLessThan(1);
  });

  it('has a gentler arrive spring than press spring', () => {
    expect(tokens.motion.arrive.stiffness).toBeLessThan(tokens.motion.press.stiffness);
  });

  it('sets body text at 17 sp and headings at 24 to 28 sp', () => {
    expect(tokens.type.body.fontSize).toBe(17);
    expect(tokens.type.h1.fontSize).toBe(28);
    expect(tokens.type.h2.fontSize).toBe(24);
  });

  it('scales type 1.15 for Large and 1.3 for Extra large', () => {
    expect(tokens.type.scale).toEqual({ normal: 1, large: 1.15, extraLarge: 1.3 });
  });

  it('names every font family so components never hard-code them', () => {
    const families = Object.values(tokens.type.family);
    expect(families.length).toBeGreaterThan(0);
    for (const family of families) expect(family).toMatch(/^(NunitoSans|NotoSansDevanagari)_\d{3}/);
  });
});
