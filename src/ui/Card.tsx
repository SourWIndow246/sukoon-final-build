import { StyleSheet, View, type ViewProps } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { OnHeroContext } from './Text';

export type CardTone = 'surface' | 'raised' | 'hero';

type CardProps = ViewProps & { tone?: CardTone };

/**
 * A leaf-cornered panel, told apart from the page by its colour alone. One level of cards on a
 * screen is enough: inside one, use space and a divider. Text placed inside a hero card switches to
 * the colour made for hero.
 */
export function Card({ tone = 'surface', style, children, ...rest }: CardProps) {
  const { c } = useTheme();

  return (
    <View {...rest} style={[styles.card, { backgroundColor: c[tone] }, style]}>
      <OnHeroContext.Provider value={tone === 'hero'}>{children}</OnHeroContext.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: tokens.space[3], ...leafCorner('card') },
});
