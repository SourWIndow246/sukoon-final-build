import { StyleSheet, View, type ViewProps } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { OnHeroContext } from './Text';

export type CardTone = 'surface' | 'raised' | 'hero';

type CardProps = ViewProps & { tone?: CardTone };

/** A rounded panel. Text placed inside a hero card switches to the colour made for hero. */
export function Card({ tone = 'surface', style, children, ...rest }: CardProps) {
  const { c } = useTheme();
  // The hero panel needs no outline, but keeps a border in its own colour so every tone is the same size.
  const borderColor = tone === 'hero' ? c.hero : c.line;

  return (
    <View {...rest} style={[styles.card, { backgroundColor: c[tone], borderColor }, style]}>
      <OnHeroContext.Provider value={tone === 'hero'}>{children}</OnHeroContext.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: tokens.space[3],
    borderWidth: tokens.border.hair,
    borderRadius: tokens.radius.md,
  },
});
