import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Text } from '../ui/Text';
import { Sprig, Vine, VINE_COLUMN } from './Vine';

/** The day the check-ins under it were made, where two leaves sprout from the vine. */
export const DayHeading = memo(function DayHeading({ title, note }: { title: string; note: string }) {
  const { largeText } = useTheme();

  return (
    <View style={styles.day}>
      {largeText ? null : (
        <>
          <Vine />
          <View style={styles.sprig}>
            <Sprig />
          </View>
        </>
      )}
      <View accessible accessibilityRole="header" accessibilityLabel={`${title}, ${note}`} style={styles.words}>
        <Text variant="title">{title}</Text>
        <Text variant="caption" muted>
          {note}
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  day: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2], paddingTop: tokens.space[3], paddingBottom: tokens.space[0] },
  sprig: { width: VINE_COLUMN, alignItems: 'center' },
  words: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: tokens.space[1] },
});
