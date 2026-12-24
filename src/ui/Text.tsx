import { createContext, useContext, type ReactNode } from 'react';
import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';

export type TextVariant = 'display' | 'title' | 'body' | 'label' | 'caption' | 'tab';

type TextProps = NativeTextProps & {
  variant?: TextVariant;
  /** Quieter colour for supporting text. Never use it for anything a person must read to act. */
  muted?: boolean;
};

/** Set by Card: text drawn on the hero panel needs its own colour to stay readable. */
export const OnHeroContext = createContext(false);

const DEVANAGARI = /[ऀ-ॿ]/;

// Vowel marks sit above and below Devanagari letters, so the lines need more room than Latin.
const DEVANAGARI_LINE_HEIGHT = 1.5;

/**
 * Android 14 makes big text grow less than small text, and it does so to the font size and the line
 * height separately, so a fixed line height ends up tight around a heading. From this font size
 * setting on, headings and Hindi leave the line height to the font, whose own spacing always fits.
 */
const OWN_SPACING_FROM = 1.15;

function plainText(node: ReactNode): string {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(plainText).join('');
  return '';
}

/** Every piece of copy in the app goes through this, so type, script and colour are decided once. */
export function Text({ variant = 'body', muted = false, style, children, ...rest }: TextProps) {
  const { c, t, fontScale } = useTheme();
  const onHero = useContext(OnHeroContext);

  const { fontFamily, fontSize, lineHeight } = {
    display: t.h1,
    title: t.h2,
    body: t.body,
    label: t.bodyStrong,
    caption: t.caption,
    tab: t.tab,
  }[variant];

  const hindi = DEVANAGARI.test(plainText(children));
  const heading = variant === 'display' || variant === 'title';
  const spacing =
    fontScale > OWN_SPACING_FROM && (heading || hindi)
      ? null
      : { lineHeight: hindi ? Math.max(lineHeight, Math.round(fontSize * DEVANAGARI_LINE_HEIGHT)) : lineHeight };

  // The hero panel has one text colour; there is no quieter variant of it.
  const color = onHero ? c.onHero : muted ? c.textMuted : c.text;

  return (
    <NativeText {...rest} style={[{ fontFamily, fontSize, ...spacing }, { color }, style]}>
      {children}
    </NativeText>
  );
}
