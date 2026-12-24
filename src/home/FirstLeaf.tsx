import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Branch, BRANCH_HEIGHT, leafHeight } from '../ui/art';
import { LEAF } from '../ui/art/shapes';
import { AddPersonIcon } from '../ui/icons';
import { PressableScale } from '../ui/PressableScale';
import { Rise } from '../ui/Rise';

const FIRST = tokens.touch * 2.5;
const LATER = tokens.touch + tokens.space[4];
const ON_WOOD = BRANCH_HEIGHT * 0.6;
const VIEW_BOX = '-2 -6 104 112';
const ICON = tokens.touch;

/** A place on the branch that somebody will have one day. */
function EmptyLeaf({ size }: { size: number }) {
  const { c } = useTheme();
  return (
    <Svg width={size} height={leafHeight(size)} viewBox={VIEW_BOX}>
      <Path d={LEAF} fill={c.foliage2} stroke={c.foliage3} strokeWidth={4} />
    </Svg>
  );
}

/**
 * The first day: a branch with room on it, and one bright leaf waiting for the first person. It is not drawn
 * with large text, where the button under it is enough.
 */
export function FirstLeaf({ onAdd }: { onAdd: () => void }) {
  const { c, largeText } = useTheme();
  const { width } = useWindowDimensions();
  if (largeText) return null;

  return (
    <View style={styles.row}>
      <View style={[styles.wood, { top: leafHeight(FIRST) - ON_WOOD }]}>
        <Branch width={width} seed={6} />
      </View>
      <Rise index={1}>
        <EmptyLeaf size={LATER} />
      </Rise>
      <Rise index={0}>
        <PressableScale
          // The button under it says the same thing, and once is enough for a screen reader.
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          onPress={onAdd}
          style={styles.first}
          testID="first-leaf"
        >
          <Svg width={FIRST} height={leafHeight(FIRST)} viewBox={VIEW_BOX} style={StyleSheet.absoluteFill}>
            <Path d={LEAF} fill={c.primary} />
          </Svg>
          <AddPersonIcon color={c.onPrimary} size={ICON} />
        </PressableScale>
      </Rise>
      <Rise index={2}>
        <EmptyLeaf size={LATER} />
      </Rise>
    </View>
  );
}

const styles = StyleSheet.create({
  // The branch comes out below the feet of the leaves.
  row: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-evenly', marginBottom: BRANCH_HEIGHT - ON_WOOD },
  wood: { position: 'absolute', left: -tokens.space[3] },
  first: { width: FIRST, height: leafHeight(FIRST), alignItems: 'center', justifyContent: 'center', paddingTop: tokens.space[2] },
});
