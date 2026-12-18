// Single source of every visual value in the app (spec section 6 and 7).
// Components read these through useTheme(); nothing outside this file uses raw
// hex colours, font sizes, radii or durations.

export type Palette = {
  bg: string;
  surface: string;
  raised: string;
  hero: string;
  line: string;
  text: string;
  textMuted: string;
  accent: string;
  primary: string;
  onPrimary: string;
  /** Text and icons placed on `hero`. */
  onHero: string;
  /** The warm light in the Sukoon mark. Decoration only: never text, never a lamp. */
  glow: string;
  /** Traffic-light lamps. */
  green: string;
  yellow: string;
  red: string;
};

export type TextStyleToken = {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
};

export type TypeScale = {
  /** Font family names as registered by the root layout; one entry per loaded face. */
  family: {
    regular: string;
    semibold: string;
    bold: string;
    extrabold: string;
    devanagari: string;
    devanagariBold: string;
  };
  /** Multipliers for the Normal / Large / Extra large text-size setting. */
  scale: { normal: number; large: number; extraLarge: number };
  h1: TextStyleToken;
  h2: TextStyleToken;
  body: TextStyleToken;
  bodyStrong: TextStyleToken;
  caption: TextStyleToken;
};

export type SpringConfig = {
  damping: number;
  stiffness: number;
  mass: number;
};

export type Tokens = {
  color: { dark: Palette; light: Palette };
  type: TypeScale;
  space: number[];
  radius: { sm: number; md: number; lg: number };
  motion: {
    fast: number;
    base: number;
    slow: number;
    meter: number;
    arrive: SpringConfig;
    press: SpringConfig;
    /** Scale a pressed button or chip springs down to. */
    pressScale: number;
    /** How long a toast stays up, in ms; long enough to read slowly. */
    toast: number;
    /** Gap in ms between one tile starting to arrive and the next. */
    stagger: number;
    /**
     * One beat of something that repeats while the app waits or listens (the typing dots, the ring
     * round the microphone), in ms. Brisk enough to read as busy, never a slow sway.
     */
    loop: number;
  };
  /** Minimum touch target in dp. */
  touch: number;
  /** Border widths in dp. */
  border: { hair: number; strong: number };
  /**
   * Opacity steps. `hidden` is for an input kept in the layout but not drawn. `tint` is how much
   * of a lamp colour is mixed into a surface for a soft wash behind readable text.
   */
  opacity: { disabled: number; hidden: number; scrim: number; tint: number };
};

const dark: Palette = {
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

const light: Palette = {
  bg: '#F9FAF6',
  surface: '#FFFFFF',
  raised: '#EAF2E6',
  hero: '#1E604B',
  line: '#E0E6DE',
  text: '#213D35',
  textMuted: '#596A60',
  // Brand green, the same as the app icon's background. The green lamp below keeps its own value.
  accent: '#0B5D4B',
  primary: '#0B5D4B',
  onPrimary: '#FFFFFF',
  onHero: '#FFFFFF',
  glow: '#F2A33A',
  green: '#0F6E56',
  yellow: '#B07A12',
  red: '#A32D2D',
};

const family = {
  regular: 'NunitoSans_400Regular',
  semibold: 'NunitoSans_600SemiBold',
  bold: 'NunitoSans_700Bold',
  extrabold: 'NunitoSans_800ExtraBold',
  devanagari: 'NotoSansDevanagari_400Regular',
  devanagariBold: 'NotoSansDevanagari_700Bold',
};

const type: TypeScale = {
  family,
  scale: { normal: 1, large: 1.15, extraLarge: 1.3 },
  h1: { fontFamily: family.extrabold, fontSize: 28, lineHeight: 34 },
  h2: { fontFamily: family.extrabold, fontSize: 24, lineHeight: 30 },
  body: { fontFamily: family.regular, fontSize: 17, lineHeight: 26 },
  bodyStrong: { fontFamily: family.bold, fontSize: 17, lineHeight: 26 },
  caption: { fontFamily: family.regular, fontSize: 14, lineHeight: 20 },
};

export const tokens: Tokens = {
  color: { dark, light },
  type,
  space: [4, 8, 12, 16, 24, 32],
  radius: { sm: 12, md: 18, lg: 24 },
  motion: {
    fast: 150,
    base: 250,
    slow: 450,
    meter: 1200,
    // Gentle spring for things arriving on screen.
    arrive: { damping: 20, stiffness: 120, mass: 1 },
    // Quicker spring for press feedback.
    press: { damping: 26, stiffness: 420, mass: 1 },
    pressScale: 0.97,
    toast: 5000,
    stagger: 60,
    loop: 1200,
  },
  touch: 48,
  border: { hair: 1, strong: 2 },
  opacity: { disabled: 0.45, hidden: 0, scrim: 0.6, tint: 0.2 },
};
