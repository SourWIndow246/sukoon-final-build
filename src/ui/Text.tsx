import { createContext, useContext, type ReactNode } from 'react';
import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';

export type TextVariant = 'display' | 'title' | 'body' | 'label' | 'caption';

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

const BOLD_VARIANTS: readonly TextVariant[] = ['display', 'title', 'label'];

function plainText(node: ReactNode): string {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(plainText).join('');
  return '';
}

/** Every piece of copy in the app goes through this, so type, script and colour are decided once. */
export function Text({ variant = 'body', muted = false, style, children, ...rest }: TextProps) {
  const { c, t, easyReading } = useTheme();
  const onHero = useContext(OnHeroContext);

  const scale = {
    display: t.h1,
    title: t.h2,
    // Easy reading makes the plain body face heavier; the stronger faces are already bold.
    body: easyReading ? { ...t.body, fontFamily: t.family.semibold } : t.body,
    label: t.bodyStrong,
    caption: t.caption,
  }[variant];

  const hindi = DEVANAGARI.test(plainText(children));
  const typeStyle = hindi
    ? {
        fontFamily: BOLD_VARIANTS.includes(variant) ? t.family.devanagariBold : t.family.devanagari,
        fontSize: scale.fontSize,
        lineHeight: Math.max(scale.lineHeight, Math.round(scale.fontSize * DEVANAGARI_LINE_HEIGHT)),
      }
    : scale;

  // The hero panel has one text colour; there is no quieter variant of it.
  const color = onHero ? c.onHero : muted ? c.textMuted : c.text;

  return (
    <NativeText {...rest} style={[typeStyle, { color }, style]}>
      {children}
    </NativeText>
  );
}
