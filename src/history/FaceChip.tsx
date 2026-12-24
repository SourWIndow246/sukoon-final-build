import type { ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { tick } from '../ui/haptics';
import { CheckIcon } from '../ui/icons';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

type FaceChipProps = {
  label: string;
  /** A face, a few faces or a lamp, before the words. Decoration: the label says it all. */
  picture: ReactNode;
  selected: boolean;
  onPress: () => void;
};

const LONGEST_NAME = tokens.touch * 3;

/**
 * A choice with a picture on it, for narrowing the list. The chosen one fills, and a tick sits on the
 * corner of its picture, so colour is not the only cue and choosing never changes a chip's width. With large
 * text a chip may be as wide as the page and as tall as its words, so no name is cut.
 */
export function FaceChip({ label, picture, selected, onPress }: FaceChipProps) {
  const { c, icon, easyReading, largeText } = useTheme();
  const { width } = useWindowDimensions();
  const look = selected
    ? { backgroundColor: c.primary, borderColor: c.primary }
    : { backgroundColor: c.surface, borderColor: c.outline };

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={() => {
        tick();
        onPress();
      }}
      style={[styles.chip, easyReading && styles.tall, largeText && { maxWidth: width - 2 * tokens.space[3] }, look]}
    >
      <View>
        {picture}
        {selected ? (
          <View style={[styles.tick, { backgroundColor: c.onPrimary }]} testID="chip-tick">
            <CheckIcon color={c.primary} size={icon.small} />
          </View>
        ) : null}
      </View>
      <Text
        variant="label"
        numberOfLines={largeText ? undefined : 2}
        style={[styles.label, !largeText && styles.short, { color: selected ? c.onPrimary : c.text }]}
      >
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: tokens.touch + tokens.space[0],
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[1],
    paddingVertical: tokens.space[0],
    paddingLeft: tokens.space[1],
    paddingRight: tokens.space[3],
    borderWidth: tokens.border.strong,
    ...leafCorner('chip'),
  },
  tall: { minHeight: tokens.touch + tokens.space[1] },
  tick: { position: 'absolute', right: -tokens.space[0], bottom: -tokens.space[0], borderRadius: tokens.radius.sm },
  label: { flexShrink: 1 },
  short: { maxWidth: LONGEST_NAME },
});
