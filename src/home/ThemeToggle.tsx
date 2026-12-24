import { StyleSheet } from 'react-native';

import { useLang } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { useSaveAppearance } from '../theme/useSaveAppearance';
import { MoonIcon, SunIcon } from '../ui/icons';
import { PressableScale } from '../ui/PressableScale';
import { switchLook } from './homeCopy';

/**
 * A sun in dark mode, a moon in light mode: one press switches to the other look and saves it.
 * It goes by the look showing now, so when the phone's own setting is on dark, the sun still
 * means light.
 */
export function ThemeToggle() {
  const { c, icon, mode, easyReading } = useTheme();
  const lang = useLang();
  const save = useSaveAppearance();
  const Icon = mode === 'dark' ? SunIcon : MoonIcon;
  const next = mode === 'dark' ? 'light' : 'dark';

  return (
    <PressableScale
      small
      accessibilityRole="button"
      accessibilityLabel={switchLook(next, lang)}
      onPress={() => void save(next)}
      testID={mode === 'dark' ? 'theme-toggle-sun' : 'theme-toggle-moon'}
      style={[styles.button, easyReading && styles.tall]}
    >
      <Icon color={c.accent} size={icon.tab} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: {
    width: tokens.touch,
    height: tokens.touch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Easy reading makes every control 56 dp, and this is the one at the top of Home.
  tall: {
    width: tokens.touch + tokens.space[1],
    height: tokens.touch + tokens.space[1],
  },
});
