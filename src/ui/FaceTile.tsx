import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { UserPlus } from 'lucide-react-native';

import type { Member } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { FaceAvatar } from './FaceAvatar';
import { usePressScale, useRiseIn } from './motion';
import { Text } from './Text';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// The picture at the top of a tile is the biggest thing on the Family screen.
const PICTURE_SIZE = tokens.touch * 2;
const ADD_ICON_SIZE = tokens.space[5];

type FrameProps = {
  index: number;
  testID: string;
  accessibilityLabel: string;
  accessibilityHint?: string;
  dashed?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  children: ReactNode;
};

/** What every tile shares: rises in after the tile before it, presses down, and is one button. */
function TileFrame({
  index,
  testID,
  accessibilityLabel,
  accessibilityHint,
  dashed = false,
  onPress,
  onLongPress,
  children,
}: FrameProps) {
  const { c } = useTheme();
  const rise = useRiseIn(index);
  const press = usePressScale(false);

  return (
    <Animated.View style={[styles.slot, rise]} testID={testID}>
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        onPress={onPress}
        onLongPress={onLongPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={[
          styles.tile,
          dashed
            ? { backgroundColor: c.bg, borderColor: c.accent, borderStyle: 'dashed', borderWidth: tokens.border.strong }
            : { backgroundColor: c.surface, borderColor: c.line },
          press.style,
        ]}
      >
        {children}
      </AnimatedPressable>
    </Animated.View>
  );
}

/** "62 · Diabetes": the age and the first condition, or just the age when none is recorded. */
function describe(member: Member): string {
  const [condition] = member.conditions;
  return condition === undefined ? `${member.age} years` : `${member.age} · ${condition}`;
}

/** What a screen reader says, in words: it would read the dot between age and condition aloud. */
function spoken(member: Member): string {
  const [condition] = member.conditions;
  const age = `${member.age} years`;
  return condition === undefined ? `${member.name}, ${age}` : `${member.name}, ${age}, ${condition}`;
}

type FaceTileProps = {
  member: Member;
  /** Position in the grid; later tiles start rising a little after earlier ones. */
  index: number;
  /** A tap: open this person. */
  onPress: () => void;
  /** Press and hold: Edit or Remove. Leave it out where holding does nothing. */
  onLongPress?: () => void;
  /** What a screen reader says a tap does. Defaults to opening their page. */
  hint?: string;
};

const DEFAULT_HINT = 'Opens their page. Press and hold to edit or remove.';

/** A big illustrated tile for one family member. */
export function FaceTile({ member, index, onPress, onLongPress, hint = DEFAULT_HINT }: FaceTileProps) {
  const line = describe(member);

  return (
    <TileFrame
      index={index}
      testID={`face-tile-${member.id}`}
      accessibilityLabel={spoken(member)}
      accessibilityHint={hint}
      onPress={onPress}
      onLongPress={onLongPress}
    >
      <FaceAvatar face={member.face} size={PICTURE_SIZE} />
      <Text variant="label" numberOfLines={1} style={styles.centred}>
        {member.name}
      </Text>
      <Text variant="caption" muted numberOfLines={1} style={styles.centred}>
        {line}
      </Text>
    </TileFrame>
  );
}

type AddTileProps = {
  label: string;
  /** How many places are left, or that there is no limit. */
  caption: string;
  index: number;
  onPress: () => void;
};

/** The tile that adds the next family member. Dashed, so it reads as a place waiting to be filled. */
export function AddTile({ label, caption, index, onPress }: AddTileProps) {
  const { c } = useTheme();

  return (
    <TileFrame
      index={index}
      testID="add-tile"
      accessibilityLabel={`${label}, ${caption}`}
      dashed
      onPress={onPress}
    >
      <View style={[styles.addPicture, { backgroundColor: c.raised }]}>
        <UserPlus color={c.accent} size={ADD_ICON_SIZE} />
      </View>
      <Text variant="label" style={styles.centred}>
        {label}
      </Text>
      <Text variant="caption" muted style={styles.centred}>
        {caption}
      </Text>
    </TileFrame>
  );
}

const styles = StyleSheet.create({
  // Fills its cell in the grid, so tiles in a row are as tall as the tallest.
  slot: { flex: 1 },
  tile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space[1],
    padding: tokens.space[3],
    borderWidth: tokens.border.hair,
    borderRadius: tokens.radius.lg,
  },
  centred: { textAlign: 'center', alignSelf: 'stretch' },
  addPicture: {
    width: PICTURE_SIZE,
    height: PICTURE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: PICTURE_SIZE / 2,
  },
});
