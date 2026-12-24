import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { LEAF } from '../ui/art/shapes';
import { Card } from '../ui/Card';
import type { SukoonIcon } from '../ui/icons';
import { Text } from '../ui/Text';

type SectionProps = {
  title: string;
  /** Drawn on a leaf before the heading. */
  icon?: SukoonIcon;
  /** Something else to draw there, such as a face. */
  mark?: ReactNode;
  /** The one part of the page that sits on a panel. */
  panel?: boolean;
  children: ReactNode;
};

/** How wide the leaf before a heading is. */
export const MARK_SIZE = tokens.space[5] + tokens.space[1];

function IconLeaf({ icon: Icon }: { icon: SukoonIcon }) {
  const { c, icon } = useTheme();
  return (
    <View style={styles.leaf}>
      <Svg
        width={MARK_SIZE}
        height={MARK_SIZE}
        viewBox="0 0 100 100"
        style={StyleSheet.absoluteFill}
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Path d={LEAF} fill={c.raised} />
      </Svg>
      <View style={styles.onLeaf}>
        <Icon color={c.accent} size={icon.small} />
      </View>
    </View>
  );
}

/**
 * A part of Settings: its heading, announced as one, with a small leaf before it to find it by, over the
 * choices. The leaf goes when text is large, so the words have the whole width.
 */
export function Section({ title, icon, mark, panel = false, children }: SectionProps) {
  const { largeText } = useTheme();
  const drawn = mark ?? (icon === undefined ? null : <IconLeaf icon={icon} />);

  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        {largeText ? null : drawn}
        <Text variant="title" accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      </View>
      {panel ? <Card style={styles.panel}>{children}</Card> : <View style={styles.choices}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: tokens.space[2] },
  heading: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  title: { flex: 1 },
  leaf: { width: MARK_SIZE, height: MARK_SIZE, alignItems: 'center', justifyContent: 'center' },
  // The leaf comes to a point at the top, so its middle is a little below the middle of the box.
  onLeaf: { marginTop: tokens.space[1] },
  choices: { gap: tokens.space[2] },
  panel: { gap: tokens.space[3] },
});
