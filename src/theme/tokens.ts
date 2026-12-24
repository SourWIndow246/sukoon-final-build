// Single source of every visual value in the app (docs/superpowers/specs, the banyan redesign).
// Components read these through useTheme(); nothing outside this file uses raw
// hex colours, font sizes, radii or durations.

export type Palette = {
  bg: string;
  surface: string;
  raised: string;
  /** Behind a person's name in the family tree. */
  plate: string;
  hero: string;
  /** Text and icons placed on `hero`. */
  onHero: string;
  /** Quiet dividers. Too faint to be the only edge of a control: that is `outline`. */
  line: string;
  /** The edge of anything that can be pressed or typed in: 3:1 on `bg` and `surface`. */
  outline: string;
  text: string;
  textMuted: string;
  accent: string;
  primary: string;
  onPrimary: string;
  /** The warm light in the Sukoon mark. Decoration only: never text, never a lamp. */
  glow: string;
  /** Leaves behind things, from the furthest to the nearest. Decoration only. */
  foliage1: string;
  foliage2: string;
  foliage3: string;
  bark: string;
  barkShade: string;
  /** The leaf a face sits on, by age. */
  leafChild: string;
  leafAdult: string;
  leafElder: string;
  /** What runs in the family, and only that. */
  kin: string;
  onKin: string;
  kinBand: string;
  /** The dark housing every lamp is drawn on. */
  lantern: string;
  /** Traffic-light lamps. Only ever drawn on `lantern`, with a sign and words; never text. */
  green: string;
  yellow: string;
  red: string;
  /** Buttons that delete or call for help. */
  danger: string;
  onDanger: string;
};

export type TextStyleToken = {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
};

export type TypeScale = {
  /**
   * Font family names as registered by the root layout; one entry per loaded face. Every face
   * covers Latin and Devanagari. The heading faces are for 20 sp and up only.
   */
  family: {
    regular: string;
    semibold: string;
    bold: string;
    heading: string;
    headingBold: string;
  };
  /** Multipliers for the Normal / Large / Extra large text-size setting. */
  scale: { normal: number; large: number; extraLarge: number };
  h1: TextStyleToken;
  h2: TextStyleToken;
  body: TextStyleToken;
  bodyStrong: TextStyleToken;
  caption: TextStyleToken;
  /** The words under the tab icons, and nothing else: the one style below 15. */
  tab: TextStyleToken;
};

/** Icon sizes in dp. */
export type IconSizes = {
  /** Beside a caption, or a tick. The smallest an icon may be. */
  small: number;
  medium: number;
  tab: number;
  large: number;
};

/** How long a spring takes to feel finished, and how much it may bounce (1 is not at all). */
export type SpringConfig = {
  duration: number;
  dampingRatio: number;
};

/** What can have leaf corners. Small icons and round buttons stay plain. */
export type LeafKind = 'button' | 'input' | 'card' | 'chip' | 'sheet';

export type Tokens = {
  color: { dark: Palette; light: Palette };
  type: TypeScale;
  icon: IconSizes;
  /** How much icons grow when the text does. */
  iconLarge: number;
  space: number[];
  radius: { sm: number; md: number; lg: number };
  /** The two radii of a leaf corner; use `leafCorner()`. */
  leaf: Record<LeafKind | 'bubble', { big: number; small: number }>;
  motion: {
    /** Press feedback, in ms. */
    press: number;
    fast: number;
    base: number;
    slow: number;
    meter: number;
    /** The tab leaf sliding along its branch. */
    tab: number;
    /** Something arriving on screen by itself: no bounce. */
    arrive: SpringConfig;
    /** Something a finger just let go of. */
    settle: SpringConfig;
    sheet: SpringConfig;
    /** Scale a pressed button or chip goes down to. */
    pressScale: number;
    /** The same for a small round button, which has to move further to be seen. */
    pressScaleSmall: number;
    /** How long the shortest toast stays up, in ms; long enough to read slowly. */
    toast: number;
    /** Added to that for each letter. */
    toastPerLetter: number;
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

// The same in both themes: the leaves people sit on, the lamps and what the lamps hang in.
const shared = {
  leafChild: '#D6F09A',
  leafAdult: '#9FD98C',
  leafElder: '#5FB583',
  lantern: '#08281C',
  green: '#46DB8B',
  yellow: '#FFD541',
  red: '#FF7466',
};

const dark: Palette = {
  ...shared,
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

const light: Palette = {
  ...shared,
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

const family = {
  regular: 'Mukta_400Regular',
  semibold: 'Mukta_600SemiBold',
  bold: 'Mukta_700Bold',
  heading: 'Laila_600SemiBold',
  headingBold: 'Laila_700Bold',
};

const type: TypeScale = {
  family,
  scale: { normal: 1, large: 1.15, extraLarge: 1.3 },
  h1: { fontFamily: family.heading, fontSize: 30, lineHeight: 38 },
  h2: { fontFamily: family.heading, fontSize: 23, lineHeight: 31 },
  body: { fontFamily: family.regular, fontSize: 17, lineHeight: 26 },
  bodyStrong: { fontFamily: family.bold, fontSize: 17, lineHeight: 26 },
  caption: { fontFamily: family.regular, fontSize: 15, lineHeight: 21 },
  tab: { fontFamily: family.semibold, fontSize: 14, lineHeight: 18 },
};

export const tokens: Tokens = {
  color: { dark, light },
  type,
  icon: { small: 20, medium: 24, tab: 28, large: 32 },
  iconLarge: 1.25,
  space: [4, 8, 12, 16, 24, 32],
  radius: { sm: 12, md: 18, lg: 24 },
  leaf: {
    button: { big: 24, small: 8 },
    input: { big: 24, small: 8 },
    card: { big: 32, small: 10 },
    chip: { big: 18, small: 6 },
    sheet: { big: 32, small: 10 },
    bubble: { big: 24, small: 6 },
  },
  motion: {
    press: 140,
    fast: 150,
    base: 220,
    slow: 400,
    meter: 1200,
    tab: 340,
    arrive: { duration: 400, dampingRatio: 1 },
    settle: { duration: 400, dampingRatio: 0.8 },
    sheet: { duration: 300, dampingRatio: 0.85 },
    pressScale: 0.97,
    pressScaleSmall: 0.92,
    toast: 5000,
    toastPerLetter: 60,
    stagger: 45,
    loop: 1200,
  },
  touch: 48,
  border: { hair: 1, strong: 2 },
  opacity: { disabled: 0.45, hidden: 0, scrim: 0.6, tint: 0.2 },
};

/**
 * The shape of everything big in the app: wide top-left and bottom-right corners, narrow other
 * two, like a leaf. Spread it into a style. A sheet meets the bottom of the screen, so only its
 * top corners are rounded.
 */
export function leafCorner(kind: LeafKind) {
  const { big, small } = tokens.leaf[kind];
  return {
    borderTopLeftRadius: big,
    borderTopRightRadius: small,
    borderBottomRightRadius: kind === 'sheet' ? 0 : big,
    borderBottomLeftRadius: kind === 'sheet' ? 0 : small,
  };
}

/** A chat bubble is round but for the one corner that points back at who said it. */
export function bubbleCorner(mine: boolean) {
  const { big, small } = tokens.leaf.bubble;
  return {
    borderTopLeftRadius: mine ? big : small,
    borderTopRightRadius: big,
    borderBottomRightRadius: mine ? small : big,
    borderBottomLeftRadius: big,
  };
}
