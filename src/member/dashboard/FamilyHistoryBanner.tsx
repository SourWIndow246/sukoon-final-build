import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Users } from 'lucide-react-native';

import { blendHex } from '../../domain/contrast';
import { useTheme } from '../../theme/ThemeProvider';
import { tokens } from '../../theme/tokens';
import { Text } from '../../ui/Text';

const ICON_SIZE = tokens.space[4];

/**
 * A soft yellow notice about a condition that runs in the family. The lamp yellow is too dark in
 * the light theme to hold text, so the banner is a wash of it over the screen colour with a
 * yellow edge, and its text keeps the normal text colour.
 */
export function FamilyHistoryBanner({ note }: { note: string }) {
  const { c } = useTheme();
  const wash = useMemo(() => blendHex(c.yellow, c.bg, tokens.opacity.tint), [c.yellow, c.bg]);

  return (
    <View
      testID="family-history-banner"
      style={[styles.banner, { backgroundColor: wash, borderColor: c.yellow }]}
    >
      <Users color={c.text} size={ICON_SIZE} />
      <Text style={styles.note}>{note}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    padding: tokens.space[3],
    borderWidth: tokens.border.strong,
    borderRadius: tokens.radius.md,
  },
  note: { flex: 1 },
});
