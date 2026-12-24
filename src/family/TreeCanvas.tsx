import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { Lang, Member } from '../domain/types';
import { conditionLabel } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { FindMeIcon, FitIcon, ZoomInIcon, ZoomOutIcon, type SukoonIcon } from '../ui/icons';
import { ageGroupOf } from '../ui/faces';
import { DECIDED, EASE_IN_OUT, useTimingTo } from '../ui/motion';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';
import { useReduceMotion } from '../ui/useReduceMotion';
import { banyanLayout, describe, relativesOf, visibleNodes, type Box, type TreeLayout } from './banyan';
import { fitScale, focusOn, lookAt, minScale, NEARLY, opening, READABLE, readable, seen, wholeTree, type Insets, type Size } from './camera';
import { boxOfDrawn } from './drawn';
import { aboutLine, healthSentences, sentencesFor, treePeople, type Traced } from './facts';
import { Hill } from './Hill';
import { nodeSize, plateLine } from './size';
import { areaOf, groundOf, leavesOf, sapOf, spanOf, wholeOf, woodOf, type LeafLook } from './treeArt';
import type { TreeCopy } from './treeCopy';
import { TreePerson, type Mark } from './TreePerson';
import { Rising, TreeSquares } from './TreeSquares';
import { useTreeCamera } from './useTreeCamera';

/** How long the whole tree takes to grow, and a line to run up it. */
const GROW_MS = 1400;
const TRACE_MS = 700;
/** Two taps this close together are one double tap. */
const DOUBLE_TAP_MS = 280;
const DOUBLE_TAP_APART = tokens.touch;
/** Small as it is, a person can be tapped from this far off, in dp. */
const REACH = 40;
/** People a condition marks are brought into sight together down to this size of the tree. */
const LEAST_TOGETHER = 0.5;
/** How dark the wood of everyone else goes. */
const DIM_WOOD = 0.35;
/** The words over people who are not linked stay readable down to this size of the tree. */
const SHELF_WORDS = 0.4;

const AGE_TONE = { child: 'leafChild', adult: 'leafAdult', elder: 'leafElder' } as const;

type TreeCanvasProps = {
  members: Member[];
  selfId: string | null;
  /** Who it opens at, when that is not you: someone just added, or asked for by another page. */
  openAt?: string | null;
  /** The person being looked at. A new object each time they are chosen, so choosing them again goes back to them. */
  focus: { id: string } | null;
  /** Their sheet is over the lower part of the window. */
  sheetOpen: boolean;
  traced: Traced | null;
  /** Grow from the roots on the way in. */
  grow: boolean;
  lang: Lang;
  words: TreeCopy;
  insets: Insets;
  onPerson: (id: string) => void;
  /** A tap where nobody is. */
  onEmpty: () => void;
  /** "Find me" when nobody is known to be you. */
  onNoSelf: () => void;
};

/** Everything about where people stand, which changes only with the family, the text size and the language. */
function useTree(members: Member[], selfId: string | null, lang: Lang) {
  const { t, fontScale, easyReading } = useTheme();
  return useMemo(() => {
    const people = treePeople(members);
    const size = nodeSize(members, selfId, lang, { t, fontScale, easyReading });
    const layout = banyanLayout(people, size, { rootId: selfId ?? undefined });
    return { people, size, layout, whole: wholeOf(layout), area: areaOf(layout), wood: woodOf(layout, size.faceY), ground: groundOf(layout), content: { width: layout.width, height: layout.height } };
  }, [members, selfId, lang, t, fontScale, easyReading]);
}

const faceOf = (layout: TreeLayout, faceY: number, id: string | null | undefined) => {
  const node = layout.nodes.find((n) => n.id === id);
  return node && { x: node.x + layout.cell.width / 2, y: node.y + faceY };
};

/** The box round these people. */
function boxAround(layout: TreeLayout, ids: ReadonlySet<string>): Box | null {
  const nodes = layout.nodes.filter((n) => ids.has(n.id));
  if (nodes.length === 0) return null;
  const [x, y] = [Math.min(...nodes.map((n) => n.x)), Math.min(...nodes.map((n) => n.y))];
  return {
    x,
    y,
    width: Math.max(...nodes.map((n) => n.x)) + layout.cell.width - x,
    height: Math.max(...nodes.map((n) => n.y)) + layout.cell.height - y,
  };
}

const markOf = (traced: Traced | null, id: string): Mark | undefined =>
  traced === null ? undefined : traced.has.has(id) ? 'has' : traced.family.has(id) ? 'family' : undefined;

/**
 * The living family tree: seen through a window that can be dragged, pinched, flicked and flown. The
 * wood is drawn in squares and only what is near exists, so a family of any size moves the same.
 */
export function TreeCanvas({
  members, selfId, openAt, focus, sheetOpen, traced, grow, lang, words, insets, onPerson, onEmpty, onNoSelf,
}: TreeCanvasProps) {
  const { c } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const reduced = useReduceMotion();
  const focusId = focus?.id ?? null;
  const { people, size, layout, whole, area, wood, ground, content } = useTree(members, selfId, lang);
  const byId = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  /** You or the one asked for, with parents, partner, brothers, sisters and children round them if they fit. */
  const start = (view: Size) => {
    const box = layout.bounds;
    const least = readable(layout.cell.height, view, insets);
    const id = [openAt, selfId].find((known) => known && byId.has(known));
    if (id) {
      const near = describe(people, id);
      const round = boxAround(layout, new Set([id, ...near.partners, ...[...near.parents, ...near.siblings, ...near.children].map((r) => r.id)])) as Box;
      const waiting = layout.unlinked.includes(id) && layout.shelf !== null;
      return opening(faceOf(layout, size.faceY, id) as { x: number; y: number }, round, waiting ? (layout.shelf as { box: Box }).box : box, view, insets, least);
    }
    // Nobody is "you" yet: whoever stands nearest the middle, never an empty place.
    const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const nearest = [...layout.nodes].sort((a, b) => Math.hypot(a.x - middle.x, a.y - middle.y) - Math.hypot(b.x - middle.x, b.y - middle.y))[0];
    const at = faceOf(layout, size.faceY, nearest?.id) ?? middle;
    return fitScale(box, view, insets) >= Math.min(least, NEARLY) ? wholeTree(box, view, insets) : lookAt(at, least, box, view, insets);
  };

  const camera = useTreeCamera({ content, box: whole, area, insets, start });
  const { x, y, scale, view, drawn, flyTo, aim, rest, now } = camera;

  // ---- growing ----
  const top = area.y;
  const foot = area.y + area.height;
  const rootsSeen = useRef<number>(undefined);
  if (rootsSeen.current === undefined) {
    const window = seen(start(view), view);
    rootsSeen.current = Math.min(foot, window.y + window.height);
  }
  const grows = grow && !reduced;
  const grown = useSharedValue(grows ? rootsSeen.current : top);
  useEffect(() => {
    if (grows) grown.set(withTiming(top, { duration: GROW_MS, easing: EASE_IN_OUT, ...DECIDED }));
    // Once, on the way in: a later change of the family brings a new canvas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- one person and their relatives ----
  const bright = useMemo(() => {
    if (focusId === null || !byId.has(focusId)) return null;
    const { blood, partners, step } = relativesOf(people, focusId);
    return new Set([focusId, ...blood, ...partners, ...step]);
  }, [people, byId, focusId]);
  const brightWood = useMemo(() => {
    if (bright === null) return null;
    const limbs = layout.limbs.filter((l) => bright.has(l.childId) && l.parentIds.some((id) => bright.has(id)));
    const pairs = new Set(limbs.map((l) => [...l.parentIds].sort().join('+')));
    const couples = layout.couples.filter((couple) => couple.ids.every((id) => bright.has(id)) || pairs.has([...couple.ids].sort().join('+')));
    return woodOf(layout, size.faceY, { limbs: new Set(limbs.map((l) => l.key)), couples: new Set(couples.map((couple) => couple.key)) });
  }, [bright, layout, size]);

  const timingTo = useTimingTo();
  const quiet = useSharedValue(0);
  useEffect(() => {
    quiet.set(timingTo(bright === null ? 0 : 1));
  }, [bright, quiet, timingTo]);
  const quietStyle = useAnimatedStyle(() => ({ opacity: 1 - (1 - DIM_WOOD) * quiet.get() }));

  // The tree goes to whoever is chosen, clear of the sheet that opens under them. With no sheet, and when
  // the sheet has gone or everyone is shown again, it lies with no more empty space than there has to be.
  const wasFocused = useRef(false);
  useEffect(() => {
    const at = now();
    const face = faceOf(layout, size.faceY, focusId);
    if (face) {
      wasFocused.current = true;
      const close = (v: Size) => Math.max(at.scale, readable(layout.cell.height, v, insets));
      flyTo((v) => (sheetOpen ? focusOn(face, close(v), content, v, insets.top, size.faceY) : lookAt(face, close(v), whole, v, insets)));
    } else if (wasFocused.current) {
      wasFocused.current = false;
      const window = seen(at, view);
      const middle = { x: window.x + window.width / 2, y: window.y + window.height / 2 };
      const close = at.scale > READABLE + 0.01;
      flyTo((v) => (!close && fitScale(whole, v, insets) >= NEARLY ? wholeTree(whole, v, insets) : lookAt(middle, at.scale, whole, v, insets)));
    }
    // Only a new choice moves it, or the sheet coming and going; a new layout must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, sheetOpen]);

  // ---- a condition ----
  const sap = useMemo(() => (traced === null ? [] : sapOf(layout, traced.trace)), [layout, traced]);
  const condition = traced?.condition ?? null;
  useEffect(() => {
    if (traced === null) return;
    // Bring the line into sight, unless the people it is about are there already: all of them when they
    // fit together, else some.
    const all = new Set([...traced.has, ...traced.family]);
    const box = boxAround(layout, all);
    if (box === null) return;
    const shows = (v: Size) => {
      const { y: from, height, ...across } = seen(rest(v), v);
      const { scale: s } = rest(v);
      const clear = { ...across, y: from + insets.top / s, height: height - (insets.top + insets.bottom) / s };
      const there = visibleNodes(layout, clear, -layout.cell.width / 2).filter((n) => all.has(n.id)).length;
      return there > 0 && (there === all.size || fitScale(box, v, insets) < LEAST_TOGETHER);
    };
    const there = (v: Size) =>
      lookAt({ x: box.x + box.width / 2, y: box.y + box.height / 2 }, Math.min(1, Math.max(LEAST_TOGETHER, fitScale(box, v, insets))), layout.bounds, v, insets);
    // The sentence about them makes the window smaller, which can hide someone who was just in it.
    if (shows(view)) aim((v) => (shows(v) ? rest(v) : there(v)));
    else flyTo(there);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [condition]);

  // ---- people ----
  const near = useMemo(() => {
    if (drawn.level === 'leaf') return [];
    return visibleNodes(layout, boxOfDrawn(drawn));
  }, [layout, drawn]);
  const labels = useMemo(() => {
    const links = sentencesFor(members, lang);
    return new Map(people.map((m) => [m.id, [m.name, aboutLine(m, m.id === selfId, lang), ...links(m), ...healthSentences(m, lang)].join('. ')]));
  }, [people, members, selfId, lang]);
  const leaves = useMemo(() => {
    if (drawn.level !== 'leaf') return null;
    const lookOf = (id: string): LeafLook => ({
      tone: AGE_TONE[ageGroupOf(byId.get(id)?.age ?? 30)],
      ring: markOf(traced, id) ?? (id === selfId ? 'you' : undefined),
    });
    const width = size.leaf;
    return {
      all: leavesOf(layout, size.faceY, width, lookOf),
      bright: bright === null ? null : leavesOf(layout, size.faceY, width, (id) => (bright.has(id) ? lookOf(id) : null)),
    };
  }, [drawn.level, layout, size, byId, traced, selfId, bright]);

  const latest = useRef(onPerson);
  latest.current = onPerson;
  const press = useCallback((id: string) => latest.current(id), []);

  // ---- taps where nobody's face is ----
  const lastTap = useRef<{ at: number; x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  useEffect(() => () => clearTimeout(lastTap.current?.timer), []);
  const tapAt = (px: number, py: number) => {
    const at = now();
    const near = layout.nodes
      .map((n) => ({ id: n.id, far: Math.hypot((n.x + layout.cell.width / 2) * at.scale + at.x - px, (n.y + size.faceY) * at.scale + at.y - py) }))
      .sort((a, b) => a.far - b.far)[0];
    if (near && near.far <= REACH) onPerson(near.id);
    else onEmpty();
  };
  const onBackground = ({ nativeEvent: { locationX, locationY } }: GestureResponderEvent) => {
    const last = lastTap.current;
    const time = Date.now();
    if (last && time - last.at < DOUBLE_TAP_MS && Math.hypot(last.x - locationX, last.y - locationY) < DOUBLE_TAP_APART) {
      clearTimeout(last.timer);
      lastTap.current = null;
      camera.toggleAt(locationX, locationY);
      return;
    }
    const timer = setTimeout(() => {
      lastTap.current = null;
      tapAt(locationX, locationY);
    }, DOUBLE_TAP_MS);
    lastTap.current = { at: time, x: locationX, y: locationY, timer };
  };

  const place = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }],
  }));

  // The ground carries on past the picture, as far as can be seen from the farthest away, and a pull more.
  const beyond = (2 * Math.max(view.width, view.height)) / minScale(whole, view, insets);
  const shelfWords = useAnimatedStyle(() => ({ transform: [{ scale: 1 / Math.min(Math.max(scale.get(), SHELF_WORDS), 1) }] }));

  const findMe = () => {
    const face = faceOf(layout, size.faceY, selfId);
    if (!face) onNoSelf();
    else {
      const at = now().scale;
      const box = layout.unlinked.includes(selfId as string) && layout.shelf ? layout.shelf.box : layout.bounds;
      flyTo((v) => lookAt(face, Math.max(at, readable(layout.cell.height, v, insets)), box, v, insets));
    }
  };

  return (
    <View style={styles.fill}>
      <GestureDetector gesture={camera.gesture}>
        <View collapsable={false} onLayout={camera.onLayout} style={styles.window} testID="tree-window">
          <Pressable accessible={false} importantForAccessibility="no" onPress={onBackground} style={StyleSheet.absoluteFill} testID="tree-background" />
          <Animated.View
            pointerEvents="box-none"
            style={[styles.tree, { width: Math.max(layout.width, 1), height: Math.max(layout.height, 1) }, place]}
            testID="tree"
          >
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.layer}>
              <View
                style={{
                  position: 'absolute', left: area.x - beyond, top: layout.height, width: area.width + beyond * 2, height: beyond, backgroundColor: c.foliage2,
                }}
              />
              <TreeSquares pieces={ground} drawn={drawn} />
            </View>
            {/* As big as what is in it: Android cuts a see-through layer off at its own edges. */}
            <Animated.View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              needsOffscreenAlphaCompositing={bright !== null}
              pointerEvents="none"
              style={[{ position: 'absolute', left: area.x, top: area.y, width: area.width, height: area.height }, quietStyle]}
              testID="tree-wood"
            >
              <View style={{ position: 'absolute', left: -area.x, top: -area.y }}>
                <Rising area={area} line={grown}>
                  <TreeSquares pieces={wood} drawn={drawn} />
                </Rising>
                {leaves ? <TreeSquares pieces={leaves.all} drawn={drawn} /> : null}
              </View>
            </Animated.View>
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={styles.layer}>
              {brightWood ? <TreeSquares pieces={brightWood} drawn={drawn} /> : null}
              {condition !== null && sap.length > 0 ? <Sap key={condition} area={area} drawn={drawn} pieces={sap} /> : null}
              {leaves && (leaves.bright ?? traced) ? <TreeSquares pieces={leaves.bright ?? leaves.all} drawn={drawn} /> : null}
            </View>
            {near.map((node) => {
              const member = byId.get(node.id);
              if (!member) return null;
              const isYou = node.id === selfId;
              const mark = markOf(traced, node.id);
              const line = plateLine(member, isYou, lang);
              const said = mark === 'has' ? words.hasIt : mark === 'family' ? words.inFamily : undefined;
              return (
                <TreePerson
                  key={node.id}
                  member={member}
                  x={node.x}
                  y={node.y}
                  size={size}
                  detail={drawn.level === 'leaf' ? 'face' : drawn.level}
                  raster={drawn.raster}
                  isYou={isYou}
                  line={said ?? line}
                  mark={mark}
                  dim={bright !== null && !bright.has(node.id)}
                  label={said === undefined ? (labels.get(node.id) as string) : `${labels.get(node.id)}. ${conditionLabel(condition as string, lang)}: ${said}`}
                  hint={words.personHint}
                  grown={grown}
                  onPress={press}
                />
              );
            })}
            {layout.shelf ? (
              <Animated.View
                pointerEvents="none"
                style={[styles.shelf, { left: layout.shelf.box.x + layout.shelf.box.width - SHELF_ROOM, top: layout.height + tokens.space[1] }, shelfWords]}
              >
                <Text variant="label" maxFontSizeMultiplier={size.fontLimit} style={styles.shelfWords}>{words.notLinked}</Text>
              </Animated.View>
            ) : null}
          </Animated.View>
          {selfId !== null && (drawn.level === 'leaf' || drawn.level === 'face') ? (
            <YouAreHere at={faceOf(layout, size.faceY - size.leaf * 0.6, selfId)} camera={camera} label={words.you} />
          ) : null}
        </View>
      </GestureDetector>
      {/* On the ground, so they never lie over anybody. */}
      <View style={[styles.controls, { backgroundColor: c.surface }]}>
        <Hill width={screenWidth} />
        <Control icon={ZoomInIcon} label={words.bigger} onPress={camera.bigger} />
        <Control icon={ZoomOutIcon} label={words.smaller} onPress={camera.smaller} />
        <Control icon={FitIcon} label={words.whole} onPress={camera.whole} />
        <Control icon={FindMeIcon} label={words.findMe} onPress={findMe} />
      </View>
    </View>
  );
}

/** Room for "Not linked yet", from the right edge of the branch it is about. */
const SHELF_ROOM = 320;

/** The line of a condition, running up the wood once. */
function Sap({ area, drawn, pieces }: { area: Box; drawn: Parameters<typeof TreeSquares>[0]['drawn']; pieces: Parameters<typeof TreeSquares>[0]['pieces'] }) {
  const reduced = useReduceMotion();
  const span = useMemo(() => spanOf(pieces), [pieces]);
  const [from, to] = span === null ? [0, 0] : [span.bottom, span.top];
  const line = useSharedValue(reduced ? to : from);
  useEffect(() => {
    line.set(reduced ? to : withTiming(to, { duration: TRACE_MS, easing: EASE_IN_OUT, ...DECIDED }));
  }, [line, reduced, to]);
  return (
    <Rising area={area} line={line} testID="tree-sap">
      <TreeSquares pieces={pieces} drawn={drawn} />
    </Rising>
  );
}

type Camera = ReturnType<typeof useTreeCamera>;

/** A small flag over your own leaf, always the same size, for when the names are too small to read. */
function YouAreHere({ at, camera: { x, y, scale }, label }: { at?: { x: number; y: number }; camera: Camera; label: string }) {
  const { c } = useTheme();
  const [px, py] = at ? [at.x, at.y] : [0, 0];
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: px * scale.get() + x.get() }, { translateY: py * scale.get() + y.get() }] }));
  if (!at) return null;
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.here, style]}
      testID="you-are-here"
    >
      <View style={[styles.flag, { backgroundColor: c.text }]}>
        <Text variant="tab" style={{ color: c.bg }}>{label}</Text>
      </View>
    </Animated.View>
  );
}

function Control({ icon: Icon, label, onPress }: { icon: SukoonIcon; label: string; onPress: () => void }) {
  const { c, icon, easyReading } = useTheme();
  const side = tokens.touch + (easyReading ? tokens.space[1] : 0);
  return (
    <PressableScale
      small
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.control, { width: side, height: side, backgroundColor: c.surface, borderColor: c.outline }]}
    >
      <Icon color={c.accent} size={icon.medium} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  window: { flex: 1, overflow: 'hidden' },
  tree: { position: 'absolute', left: 0, top: 0, transformOrigin: 'top left' },
  layer: { position: 'absolute', left: 0, top: 0 },
  // It gets bigger as the tree gets smaller, towards the family and never out of the window.
  shelf: { position: 'absolute', width: SHELF_ROOM, transformOrigin: 'top right' },
  shelfWords: { textAlign: 'right' },
  here: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  flag: {
    position: 'absolute',
    bottom: 0,
    width: tokens.touch,
    marginLeft: -tokens.touch / 2,
    alignItems: 'center',
    paddingHorizontal: tokens.space[0],
    borderRadius: tokens.radius.sm,
  },
  controls: { flexDirection: 'row', justifyContent: 'center', gap: tokens.space[1], paddingVertical: tokens.space[0] },
  control: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: tokens.border.strong,
    borderTopLeftRadius: tokens.leaf.chip.big,
    borderBottomRightRadius: tokens.leaf.chip.big,
    borderTopRightRadius: tokens.leaf.chip.small,
    borderBottomLeftRadius: tokens.leaf.chip.small,
  },
});
