import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';

import type { Member } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { LeafAvatar, leafHeight } from '../ui/art/LeafAvatar';
import { KinIcon } from '../ui/icons';
import { useTimingTo } from '../ui/motion';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';
import type { Detail } from './banyan';
import type { NodeSize } from './size';
import { Fine } from './TreeSquares';

/** What the condition being shown has to do with this person. */
export type Mark = 'has' | 'family';

type TreePersonProps = {
  member: Member;
  x: number;
  y: number;
  size: NodeSize;
  detail: Detail;
  raster: number;
  isYou: boolean;
  /** Under the name: who they are to you or, while a condition is shown, what it has to do with them. */
  line: string;
  mark?: Mark;
  /** Not one of the people being looked at. */
  dim: boolean;
  label: string;
  hint: string;
  /** Everything above this height is still to grow. */
  grown: SharedValue<number>;
  onPress: (id: string) => void;
};

const DIM = 0.32;
const BADGE = 26;
/** With only a name to show, it can be bigger. */
const NAME_ONLY = 1.25;

/**
 * One person on the tree: their face on a leaf with their name under it. Pressed, it goes down like a
 * button; the outer view holds its place and lets it come in with the wood.
 */
export const TreePerson = memo(function TreePerson({
  member, x, y, size, detail, raster, isYou, line, mark, dim, label, hint, grown, onPress,
}: TreePersonProps) {
  const { c, t } = useTheme();
  const { cellWidth, cellHeight, leaf, plateTop } = size;
  const timingTo = useTimingTo();
  const dimmed = useSharedValue(dim ? 1 : 0);
  useEffect(() => {
    dimmed.set(timingTo(dim ? 1 : 0));
  }, [dim, dimmed, timingTo]);

  const foot = y + cellHeight;
  const appear = useAnimatedStyle(() => {
    const here = Math.min(Math.max((foot - grown.get()) / cellHeight, 0), 1);
    return { opacity: here * (1 - (1 - DIM) * dimmed.get()), transform: [{ scale: 0.9 + 0.1 * here }] };
  });

  const k = leaf / 72;
  const badge = BADGE * k;
  const [name, about] = [t.bodyStrong, t.caption];
  const ring = mark ?? (isYou ? 'you' : 'none');

  return (
    <Animated.View
      needsOffscreenAlphaCompositing={dim}
      pointerEvents="box-none"
      style={[styles.place, { left: x, top: y, width: cellWidth, height: cellHeight }, appear]}
      testID={`tree-place-${member.id}`}
    >
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={hint}
        onPress={() => onPress(member.id)}
        style={styles.person}
        testID={`tree-person-${member.id}`}
      >
        <Fine width={leaf} height={leafHeight(leaf)} raster={raster}>
          {(s) => <LeafAvatar face={member.face} age={member.age} size={leaf * s} ring={ring} />}
        </Fine>
        {detail === 'face' ? null : (
          <View
            style={[
              styles.plate,
              { top: plateTop, backgroundColor: c.plate, borderColor: mark ? c.kin : isYou ? c.text : c.plate },
            ]}
          >
            <Text
              variant="label"
              maxFontSizeMultiplier={size.fontLimit}
              numberOfLines={detail === 'full' ? size.nameLines : 2}
              style={[styles.centred, detail === 'name' && { fontSize: name.fontSize * NAME_ONLY, lineHeight: name.lineHeight }]}
            >
              {member.name}
            </Text>
            {detail === 'full' && line !== '' ? (
              <Text
                muted={mark === undefined}
                variant="caption"
                maxFontSizeMultiplier={size.fontLimit}
                numberOfLines={size.aboutLines}
                style={[styles.centred, mark !== undefined && { fontFamily: t.family.semibold, lineHeight: about.lineHeight }]}
              >
                {line}
              </Text>
            ) : null}
          </View>
        )}
        {mark === undefined ? null : (
          <View
            pointerEvents="none"
            style={[
              styles.badge,
              {
                width: badge,
                height: badge,
                borderRadius: badge / 2,
                left: cellWidth / 2 + leaf * 0.24,
                borderColor: c.kin,
                backgroundColor: mark === 'has' ? c.kin : c.plate,
              },
            ]}
            testID={`tree-mark-${mark}`}
          >
            <Fine width={badge * 0.7} height={badge * 0.7} raster={raster}>
              {(s) => <KinIcon color={mark === 'has' ? c.onKin : c.kin} size={badge * 0.7 * s} />}
            </Fine>
          </View>
        )}
      </PressableScale>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  place: { position: 'absolute' },
  person: { flex: 1, alignItems: 'center' },
  plate: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: tokens.space[0],
    borderWidth: tokens.border.hair,
    borderTopLeftRadius: tokens.leaf.chip.big,
    borderBottomRightRadius: tokens.leaf.chip.big,
    borderTopRightRadius: tokens.leaf.chip.small,
    borderBottomLeftRadius: tokens.leaf.chip.small,
  },
  centred: { textAlign: 'center' },
  badge: { position: 'absolute', top: 0, alignItems: 'center', justifyContent: 'center', borderWidth: tokens.border.strong },
});
