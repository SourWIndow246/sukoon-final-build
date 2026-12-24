import { blendHex, contrastRatio } from '../../src/domain/contrast';
import { leafCorner, tokens, type Palette } from '../../src/theme/tokens';

const MIN_CONTRAST = 4.5;
const MIN_GRAPHIC_CONTRAST = 3;

// Typed out from the table in the banyan redesign spec.
const both = {
  leafChild: '#D6F09A',
  leafAdult: '#9FD98C',
  leafElder: '#5FB583',
  lantern: '#08281C',
  green: '#46DB8B',
  yellow: '#FFD541',
  red: '#FF7466',
};

const darkSpec = {
  ...both,
  bg: '#0C3828',
  surface: '#17543D',
  raised: '#1F6549',
  plate: '#1E6448',
  hero: '#17543D',
  onHero: '#F2FAEA',
  line: '#2B6B50',
  outline: '#74B493',
  text: '#F2FAEA',
  textMuted: '#BFDEC0',
  accent: '#CDEB8B',
  primary: '#CDEB8B',
  onPrimary: '#0C3828',
  glow: '#FFC98C',
  foliage1: '#0F422F',
  foliage2: '#145139',
  foliage3: '#1C6446',
  bark: '#A98760',
  barkShade: '#8A6C49',
  kin: '#E2BAFB',
  onKin: '#2A1238',
  kinBand: '#472F5E',
  danger: '#FF7466',
  onDanger: '#2A0A06',
};

const lightSpec = {
  ...both,
  bg: '#DDF0CC',
  surface: '#F4FCEB',
  raised: '#C6E4B1',
  plate: '#F4FCEB',
  hero: '#0F5C40',
  onHero: '#FFFFFF',
  line: '#B5D79C',
  outline: '#5C934E',
  text: '#10382A',
  textMuted: '#2C5440',
  accent: '#0F5C40',
  primary: '#0F5C40',
  onPrimary: '#FFFFFF',
  glow: '#F59A45',
  foliage1: '#CBE7B4',
  foliage2: '#B2DA98',
  foliage3: '#8CC374',
  bark: '#93704A',
  barkShade: '#7A5B3A',
  kin: '#76338F',
  onKin: '#FFFFFF',
  kinBand: '#EBD9F3',
  danger: '#A32D2D',
  onDanger: '#FFFFFF',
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
    ['text', 'plate'],
    ['textMuted', 'plate'],
    ['text', 'kinBand'],
    ['textMuted', 'kinBand'],
    ['kin', 'bg'],
    ['onKin', 'kin'],
    ['onDanger', 'danger'],
  ] as const)('%s on %s is at least 4.5:1', (fg, bg) => {
    expect(contrastRatio(palette[fg], palette[bg])).toBeGreaterThanOrEqual(MIN_CONTRAST);
  });

  // Shapes, not text, so WCAG asks for 3:1 against what they sit on. Lamps sit only on a lantern.
  it.each([
    ['green', 'lantern'],
    ['yellow', 'lantern'],
    ['red', 'lantern'],
    ['outline', 'bg'],
    ['outline', 'surface'],
    ['primary', 'bg'],
    ['primary', 'surface'],
    ['danger', 'bg'],
    ['danger', 'surface'],
  ] as const)('%s on %s is at least 3:1', (fg, bg) => {
    expect(contrastRatio(palette[fg], palette[bg])).toBeGreaterThanOrEqual(MIN_GRAPHIC_CONTRAST);
  });

  it('is clearly green, never grey or black: green leads both other channels in every surface', () => {
    for (const key of ['bg', 'surface', 'raised'] as const) {
      const [r, g, b] = [1, 3, 5].map((at) => parseInt(palette[key].slice(at, at + 2), 16));
      expect(g - Math.max(r, b)).toBeGreaterThanOrEqual(8);
    }
  });
});

describe('non-colour tokens', () => {
  it('uses the spec radius, spacing, touch and motion values', () => {
    expect(tokens.radius).toEqual({ sm: 12, md: 18, lg: 24 });
    expect(tokens.space).toEqual([4, 8, 12, 16, 24, 32]);
    expect(tokens.touch).toBe(48);
    expect(tokens.motion).toMatchObject({ press: 140, fast: 150, base: 220, slow: 400, meter: 1200 });
  });

  it('has border widths, a disabled opacity and the other shared motion values', () => {
    expect(tokens.border).toEqual({ hair: 1, strong: 2 });
    expect(tokens.opacity).toEqual({ disabled: 0.45, hidden: 0, scrim: 0.6, tint: 0.2 });
    expect(tokens.motion.pressScale).toBe(0.97);
    expect(tokens.motion.toast).toBe(5000);
  });

  it('staggers tiles that arrive together by 45 ms each', () => {
    expect(tokens.motion.stagger).toBe(45);
  });

  it('keeps the disabled look visible enough to read', () => {
    expect(tokens.opacity.disabled).toBeGreaterThan(0.3);
    expect(tokens.opacity.disabled).toBeLessThan(1);
  });

  it('lets only what a finger let go of bounce', () => {
    expect(tokens.motion.arrive).toEqual({ duration: 400, dampingRatio: 1 });
    expect(tokens.motion.settle).toEqual({ duration: 400, dampingRatio: 0.8 });
    expect(tokens.motion.sheet).toEqual({ duration: 300, dampingRatio: 0.85 });
  });

  it('gives a leaf two wide corners across from each other, and two narrow ones', () => {
    expect(leafCorner('button')).toEqual({
      borderTopLeftRadius: 24,
      borderTopRightRadius: 8,
      borderBottomRightRadius: 24,
      borderBottomLeftRadius: 8,
    });
    expect(leafCorner('card')).toMatchObject({ borderTopLeftRadius: 32, borderTopRightRadius: 10 });
    expect(leafCorner('chip')).toMatchObject({ borderTopLeftRadius: 18, borderTopRightRadius: 6 });
    // A sheet stands on the bottom edge of the screen.
    expect(leafCorner('sheet')).toMatchObject({ borderBottomRightRadius: 0, borderBottomLeftRadius: 0 });
  });

  it('sets body text at 17 sp and headings at 23 and 30 sp', () => {
    expect(tokens.type.body.fontSize).toBe(17);
    expect(tokens.type.h1.fontSize).toBe(30);
    expect(tokens.type.h2.fontSize).toBe(23);
  });

  it('keeps everything a person must read at 15 sp or more, and tab labels at 14', () => {
    const { h1, h2, body, bodyStrong, caption, tab } = tokens.type;
    for (const style of [h1, h2, body, bodyStrong, caption]) expect(style.fontSize).toBeGreaterThanOrEqual(15);
    expect(tab.fontSize).toBe(14);
  });

  it('uses the heading faces only at 20 sp and up', () => {
    const { family, ...styles } = tokens.type;
    for (const style of [styles.h1, styles.h2, styles.body, styles.bodyStrong, styles.caption, styles.tab]) {
      const heading = style.fontFamily === family.heading || style.fontFamily === family.headingBold;
      expect(heading).toBe(style.fontSize >= 20);
    }
  });

  it('has no icon smaller than 20 dp', () => {
    expect(tokens.icon).toEqual({ small: 20, medium: 24, tab: 28, large: 32 });
    expect(tokens.iconLarge).toBe(1.25);
  });

  it('scales type 1.15 for Large and 1.3 for Extra large', () => {
    expect(tokens.type.scale).toEqual({ normal: 1, large: 1.15, extraLarge: 1.3 });
  });

  it('names every font family so components never hard-code them', () => {
    const families = Object.values(tokens.type.family);
    expect(families.length).toBeGreaterThan(0);
    for (const family of families) expect(family).toMatch(/^(Laila|Mukta)_\d{3}/);
  });
});
