import { StyleSheet, View } from 'react-native';

import { useLang } from '../i18n';
import { useTheme, type ThemeMode } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { useSaveAppearance } from '../theme/useSaveAppearance';
import { tick } from '../ui/haptics';
import { CheckIcon, SunIcon } from '../ui/icons';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';
import { EasyReadingRow } from './EasyReadingSection';
import { LOOK_BOX, LookPicture } from './LookPicture';
import { Section } from './Section';
import { lookName, lookTitle } from './settingsCopy';

const LOOKS: readonly ThemeMode[] = ['dark', 'light', 'system'];
type LookTileProps = { look: ThemeMode; chosen: boolean; onChoose: () => void };

/** One look, as a small picture of the app in it with its name. The chosen one has a heavy edge and a tick. */
function LookTile({ look, chosen, onChoose }: LookTileProps) {
  const { c, icon, largeText } = useTheme();
  const name = lookName(look, useLang());

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ selected: chosen }}
      onPress={() => {
        tick();
        onChoose();
      }}
      style={largeText ? styles.wideTile : styles.tile}
    >
      <View style={largeText ? styles.smallPicture : null}>
        <View style={[styles.picture, { borderColor: chosen ? c.accent : c.outline }]}>
          <LookPicture mode={look} />
          {/* A second edge inside the first: heavier, and nothing moves. */}
          {chosen ? <View style={[styles.inner, { borderColor: c.accent }]} /> : null}
        </View>
        {chosen ? (
          <View style={[styles.tick, { backgroundColor: c.primary, borderColor: c.bg }]}>
            <CheckIcon color={c.onPrimary} size={icon.small} />
          </View>
        ) : null}
      </View>
      <Text variant="label" style={largeText ? styles.fill : styles.name}>
        {name}
      </Text>
    </PressableScale>
  );
}

/** How the app looks: dark, light or as the phone is, then Easy reading. Each is saved, then the whole app changes. */
export function AppearanceSection() {
  const { preference, largeText } = useTheme();
  const save = useSaveAppearance();
  const lang = useLang();

  return (
    <Section title={lookTitle(lang)} icon={SunIcon}>
      <View style={largeText ? styles.column : styles.row}>
        {LOOKS.map((look) => (
          <LookTile key={look} look={look} chosen={look === preference} onChoose={() => void save(look)} />
        ))}
      </View>
      <EasyReadingRow />
    </Section>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: tokens.space[1] },
  column: { gap: tokens.space[1] },
  tile: { flex: 1, gap: tokens.space[1] },
  wideTile: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  smallPicture: { width: tokens.touch * 2 },
  fill: { flex: 1 },
  picture: {
    aspectRatio: LOOK_BOX.width / LOOK_BOX.height,
    borderWidth: tokens.border.strong,
    overflow: 'hidden',
    ...leafCorner('chip'),
  },
  inner: { ...StyleSheet.absoluteFill, borderWidth: tokens.border.strong, ...leafCorner('chip') },
  tick: { position: 'absolute', right: 0, bottom: 0, borderWidth: tokens.border.strong, borderRadius: tokens.radius.lg },
  name: { textAlign: 'center' },
});
