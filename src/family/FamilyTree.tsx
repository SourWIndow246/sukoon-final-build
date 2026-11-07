import { PixelRatio, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { G, Line } from 'react-native-svg';

import { useDb } from '../db/DbProvider';
import { listMembers } from '../db/members';
import { familyCondition } from '../domain/family';
import type { Member } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { useFocusLoad } from '../ui/useFocusLoad';
import { treeLayout, type TreeSize } from './treeLayout';
import { EMPTY_TREE, FAMILY_TREE, childOf } from './treeCopy';

// Boxes are wider with Easy reading, and as tall as their text needs at the phone's font size:
// the name, the relation and up to two lines of conditions.
const BOX_WIDTH = 136;
const EASY_BOX_WIDTH = 184;
const BOX_PADDING = tokens.space[2];
const LINE_WIDTH = 2;

function boxSize(t: ReturnType<typeof useTheme>['t'], easyReading: boolean): TreeSize {
  const lines = t.bodyStrong.lineHeight + t.body.lineHeight + 2 * t.caption.lineHeight;
  return {
    boxWidth: easyReading ? EASY_BOX_WIDTH : BOX_WIDTH,
    boxHeight: Math.ceil(lines * PixelRatio.getFontScale() + 2 * BOX_PADDING),
    gapX: tokens.space[3],
    gapY: tokens.space[5],
  };
}

/** The family-history conditions this person has or carries, each once. */
function carried(member: Member): string[] {
  const conditions = [...member.familyFlags, ...member.conditions].map((raw) => familyCondition(raw));
  return [...new Set(conditions.filter((c): c is string => c !== null))];
}

type BoxProps = { member: Member; parents: string[]; x: number; y: number; size: TreeSize; onPress: () => void };

function PersonBox({ member, parents, x, y, size, onPress }: BoxProps) {
  const { c } = useTheme();
  const conditions = carried(member);
  const label = [member.name, member.relation, parents.length > 0 ? childOf(parents) : '', ...conditions]
    .filter((part) => part.trim() !== '')
    .join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID={`tree-box-${member.id}`}
      style={[
        styles.box,
        { left: x, top: y, width: size.boxWidth, height: size.boxHeight, backgroundColor: c.surface, borderColor: c.accent },
      ]}
    >
      <Text variant="label" numberOfLines={1}>
        {member.name}
      </Text>
      {member.relation.trim() !== '' ? (
        <Text muted numberOfLines={1}>
          {member.relation}
        </Text>
      ) : null}
      {conditions.length > 0 ? (
        <Text variant="caption" numberOfLines={2}>
          {conditions.join(', ')}
        </Text>
      ) : null}
    </Pressable>
  );
}

/**
 * The family as a flowchart, eldest at the top, from the parent links people were given: a line
 * runs down from each pair of parents to their children. Each box opens the person's page and, read
 * out, says whose child they are and which family-history conditions they carry. A wide family
 * scrolls sideways.
 */
export function FamilyTree() {
  const db = useDb();
  const router = useRouter();
  const { c, t, easyReading } = useTheme();
  const { data } = useFocusLoad(() => listMembers(db), [db]);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/family'));

  const members = data ?? [];
  const size = boxSize(t, easyReading);
  const layout = treeLayout(members, size);
  const nameOf = new Map(members.map((m) => [m.id, m.name]));

  return (
    <Screen scroll title={FAMILY_TREE}>
      <View style={styles.page}>
        {data !== null && members.length === 0 ? <Text>{EMPTY_TREE}</Text> : null}
        {layout.nodes.length > 0 ? (
          <ScrollView horizontal testID="tree-chart" contentContainerStyle={styles.chartScroll}>
            <View style={{ width: layout.width, height: layout.height }}>
              {/* The lines only show the links the boxes already say out loud. */}
              <Svg
                width={layout.width}
                height={layout.height}
                style={StyleSheet.absoluteFill}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                {layout.links.map((link) => (
                  <G key={link.parentIds.join('+')} testID={`tree-link-${link.parentIds.join('+')}`}>
                    {link.lines.map(([x1, y1, x2, y2], i) => (
                      <Line
                        key={i}
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={c.textMuted}
                        strokeWidth={LINE_WIDTH}
                        strokeLinecap="round"
                      />
                    ))}
                  </G>
                ))}
              </Svg>
              {layout.nodes.map(({ member, x, y }) => (
                <PersonBox
                  key={member.id}
                  member={member}
                  parents={member.parentIds.map((id) => nameOf.get(id)).filter((name): name is string => name !== undefined)}
                  x={x}
                  y={y}
                  size={size}
                  onPress={() => router.push(`/member/${encodeURIComponent(member.id)}`)}
                />
              ))}
            </View>
          </ScrollView>
        ) : null}
        <Button label="Back" variant="ghost" onPress={close} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: tokens.space[4] },
  chartScroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: tokens.space[1] },
  box: {
    position: 'absolute',
    justifyContent: 'center',
    padding: BOX_PADDING,
    borderWidth: tokens.border.hair,
    borderRadius: tokens.radius.md,
  },
});
