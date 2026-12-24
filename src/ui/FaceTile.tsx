import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import type { Lang, Member } from '../domain/types';
import { conditionLabel, say, useLang } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { LeafAvatar, leafHeight } from './art/LeafAvatar';
import { AddPersonIcon } from './icons';
import { useRiseIn } from './motion';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

// The picture is the biggest thing on a tile.
const PICTURE_SIZE = tokens.touch * 2;
/** Beside the words, when they need the width more than the picture does. */
const SIDE_PICTURE_SIZE = tokens.touch + tokens.space[4];

type FrameProps = {
  index: number;
  testID: string;
  accessibilityLabel: string;
  accessibilityHint?: string;
  dashed?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  /** Handed the size to draw at. */
  picture: (size: number) => ReactNode;
  children: ReactNode;
};

/**
 * What every tile shares: rises in after the tile before it, presses down, and is one button. The
 * picture is above the words, or beside them when text is large; put the tiles in one column then
 * (`useTheme().largeText`).
 */
function TileFrame({
  index,
  testID,
  accessibilityLabel,
  accessibilityHint,
  dashed = false,
  onPress,
  onLongPress,
  picture,
  children,
}: FrameProps) {
  const { c, largeText } = useTheme();
  const rise = useRiseIn(index);

  return (
    <Animated.View style={[styles.slot, rise]} testID={testID}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        onPress={onPress}
        onLongPress={onLongPress}
        style={[
          styles.tile,
          largeText && styles.wide,
          dashed
            ? { backgroundColor: c.bg, borderColor: c.outline, borderStyle: 'dashed' }
            : { backgroundColor: c.surface, borderColor: c.surface },
        ]}
      >
        {picture(largeText ? SIDE_PICTURE_SIZE : PICTURE_SIZE)}
        <View style={largeText ? styles.beside : styles.beneath}>{children}</View>
      </PressableScale>
    </Animated.View>
  );
}

/** "62 years", or in months for a baby, or what the family says of someone who has died. */
function ageWords(member: Member, lang: Lang): string {
  if (member.passedAway) return say(lang, 'In our memory', 'हमारी यादों में', 'Hamari yaadon mein');
  const { age, ageMonths } = member;
  if (ageMonths !== undefined) {
    const one = ageMonths === 1;
    return say(
      lang,
      `${ageMonths} ${one ? 'month' : 'months'}`,
      `${ageMonths} ${one ? 'महीना' : 'महीने'}`,
      `${ageMonths} ${one ? 'mahina' : 'mahine'}`,
    );
  }
  return say(lang, `${age} ${age === 1 ? 'year' : 'years'}`, `${age} साल`, `${age} saal`);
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

/** A big illustrated tile for one family member: their face, name, age and first condition. */
export function FaceTile({ member, index, onPress, onLongPress, hint }: FaceTileProps) {
  const lang = useLang();
  const age = ageWords(member, lang);
  const [condition] = member.passedAway ? [] : member.conditions;
  const facts = condition === undefined ? [age] : [age, conditionLabel(condition, lang)];
  const opens =
    hint ??
    say(
      lang,
      'Opens their page. Press and hold to edit or remove.',
      'इनका पेज खुलेगा। बदलने या हटाने के लिए दबाकर रखें।',
      'Inka page khulega. Badalne ya hatane ke liye dabakar rakhein.',
    );

  return (
    <TileFrame
      index={index}
      testID={`face-tile-${member.id}`}
      // In words: a screen reader would read the dot between age and condition aloud.
      accessibilityLabel={[member.name, ...facts].join(', ')}
      accessibilityHint={opens}
      onPress={onPress}
      onLongPress={onLongPress}
      picture={(size) => <LeafAvatar face={member.face} age={member.age} size={size} />}
    >
      <TileWords name={member.name} line={facts.join(' · ')} />
    </TileFrame>
  );
}

/** Two lines each, so relatives with long or similar names can be told apart. */
function TileWords({ name, line }: { name: string; line: string }) {
  const { largeText } = useTheme();
  const place = largeText ? undefined : styles.centred;
  return (
    <>
      <Text variant="label" numberOfLines={2} style={place}>
        {name}
      </Text>
      <Text variant="caption" muted numberOfLines={2} style={place}>
        {line}
      </Text>
    </>
  );
}

type AddTileProps = {
  label: string;
  /** What adding someone is for, or that there is no limit. */
  caption: string;
  index: number;
  onPress: () => void;
};

/** The tile that adds the next family member. Dashed, so it reads as a place waiting to be filled. */
export function AddTile({ label, caption, index, onPress }: AddTileProps) {
  const { c, icon } = useTheme();

  return (
    <TileFrame
      index={index}
      testID="add-tile"
      accessibilityLabel={`${label}, ${caption}`}
      dashed
      onPress={onPress}
      picture={(size) => (
        <View style={[styles.addPicture, { backgroundColor: c.raised, width: size, height: leafHeight(size) }]}>
          <AddPersonIcon color={c.accent} size={icon.large} />
        </View>
      )}
    >
      <TileWords name={label} line={caption} />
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
    borderWidth: tokens.border.strong,
    ...leafCorner('card'),
  },
  wide: { flexDirection: 'row', justifyContent: 'flex-start', gap: tokens.space[3] },
  beneath: { alignSelf: 'stretch' },
  beside: { flex: 1 },
  centred: { textAlign: 'center' },
  addPicture: { alignItems: 'center', justifyContent: 'center', ...leafCorner('card') },
});
