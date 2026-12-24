import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import type { Db } from '../db/Db';
import { useDb } from '../db/DbProvider';
import { listMembers } from '../db/members';
import { getSetting, setSetting } from '../db/settings';
import { familyCondition, selfMember } from '../domain/family';
import type { Member } from '../domain/types';
import { useLang } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { LeafAvatar } from '../ui/art/LeafAvatar';
import { Branch } from '../ui/art/Branch';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { AddPersonIcon, BackIcon, ListIcon, RetryIcon, TreeIcon } from '../ui/icons';
import { PressableScale } from '../ui/PressableScale';
import { Rise } from '../ui/Rise';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { useFocusLoad } from '../ui/useFocusLoad';
import { useOpenOnce } from '../ui/useOpenOnce';
import { readFamily } from './banyan/family';
import { Conditions } from './Conditions';
import { conditionsIn, shapeOf, traceCondition, tracedSentence, treePeople } from './facts';
import { PersonSheet, type RelativeLink } from './PersonSheet';
import { TreeBackdrop } from './TreeBackdrop';
import { CONTROLS_ROOM, TreeCanvas } from './TreeCanvas';
import { treeCopy, type TreeCopy } from './treeCopy';
import { TreeList } from './TreeList';
import { useScreenReader } from './useScreenReader';

type Loaded = {
  members: Member[];
  selfId: string | null;
  shape: string;
  /** Whether the tree has not been seen since the family last changed. */
  grow: boolean;
};

async function load(db: Db): Promise<Loaded> {
  const members = await listMembers(db);
  const shape = shapeOf(members);
  const [self, seen] = [await getSetting(db, 'selfId'), await getSetting(db, 'treeSeen')];
  return { members, selfId: selfMember(self, members)?.id ?? null, shape, grow: seen !== shape };
}

/** How many rows the family that is linked together has. */
function generationsIn(members: Member[]): number {
  const family = readFamily(treePeople(members));
  return Math.max(0, ...family.generation) + 1;
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) || null;

/** The tab bar lies over the last of the page. */
const UNDER_TABS = tokens.space[4];

/**
 * The family, as the living tree or as a list that says the same in words. On its own page
 * (`/family-tree`, with `focus` for a person and `trace` for a condition) it also has a way back.
 */
export function FamilyScreen({ inTabs = false }: { inTabs?: boolean }) {
  const db = useDb();
  const router = useRouter();
  const once = useOpenOnce();
  const toast = useToast();
  const lang = useLang();
  const words = useMemo(() => treeCopy(lang), [lang]);
  const { c, largeText, easyReading } = useTheme();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ focus?: string | string[]; trace?: string | string[] }>();
  const asked = one(params.focus);
  const traceAsked = one(params.trace);

  const { data, error, reload } = useFocusLoad(() => load(db), [db]);
  const members = useMemo(() => data?.members ?? [], [data]);
  const selfId = data?.selfId ?? null;

  // Someone who was not here at the last look has just been added: the tree opens at them.
  const before = useRef<{ shape: string; ids: Set<string> } | null>(null);
  const [openAt, setOpenAt] = useState<string | null>(asked);
  const [shown, setShown] = useState<Loaded | null>(null);
  if (data !== null && shown !== data) {
    const last = before.current;
    const added = last === null ? [] : data.members.filter((m) => !last.ids.has(m.id));
    if (added.length === 1) setOpenAt(added[0].id);
    else if (last !== null && last.shape !== data.shape) setOpenAt(null);
    before.current = { shape: data.shape, ids: new Set(data.members.map((m) => m.id)) };
    setShown(data);
  }

  const [focus, setFocus] = useState<{ id: string } | null>(asked === null ? null : { id: asked });
  const [person, setPerson] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [chosen, setChosen] = useState<string | null>(traceAsked === null ? null : familyCondition(traceAsked));

  const reader = useScreenReader();
  const [picked, setPicked] = useState<'tree' | 'list' | null>(null);
  const view = picked ?? (reader || largeText ? 'list' : 'tree');

  // Seen once, it does not grow again until the family changes.
  const [grownShape, setGrownShape] = useState<string | null>(null);
  const shape = data?.shape ?? null;
  const grow = data?.grow === true && grownShape !== shape;
  const treeUp = view === 'tree' && members.length > 0;
  useEffect(() => {
    if (!treeUp || !grow || shape === null) return;
    setGrownShape(shape);
    setSetting(db, 'treeSeen', shape).catch(() => undefined); // then it only grows once more
  }, [db, treeUp, grow, shape]);

  const conditions = useMemo(() => conditionsIn(members), [members]);
  const condition = chosen !== null && conditions.includes(chosen) ? chosen : null;
  const traced = useMemo(() => (condition === null ? null : traceCondition(treePeople(members), condition)), [members, condition]);
  const sentence = useMemo(() => (traced === null ? null : tracedSentence(traced, members, lang)), [traced, members, lang]);
  const generations = useMemo(() => generationsIn(members), [members]);

  const onSheet = useKept(members.find((m) => m.id === person) ?? null);

  const go = (to: Href) => once(() => router.push(to));
  const add = () => go('/member/edit');
  const back = () => once(() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/family')));
  const from = (path: Href) => {
    setSheetOpen(false);
    go(path);
  };

  const openPerson = useCallback((id: string) => {
    setFocus({ id });
    setPerson(id);
    setSheetOpen(true);
  }, []);

  async function thisIsMe(id: string) {
    try {
      await setSetting(db, 'selfId', id);
    } catch {
      setSheetOpen(false);
      toast.show(words.notSaved, 'error');
      return;
    }
    setSheetOpen(false);
    toast.show(words.nowYou, 'success');
    reload();
  }

  const heading = (
    <Heading
      words={words}
      line={members.length > 0 ? words.size(members.length, generations) : null}
      onAdd={members.length > 0 ? add : undefined}
      onBack={inTabs ? undefined : back}
    />
  );
  const toggle = (
    <View style={styles.switch}>
      <Chip icon={TreeIcon} label={words.tree} selected={view === 'tree'} onPress={() => setPicked('tree')} />
      <Chip icon={ListIcon} label={words.list} selected={view === 'list'} onPress={() => setPicked('list')} />
    </View>
  );
  const conditionStrip =
    conditions.length > 0 ? (
      <Conditions chosen={condition} conditions={conditions} lang={lang} onChoose={setChosen} sentence={sentence} words={words} />
    ) : null;

  const focused = focus === null ? undefined : members.find((m) => m.id === focus.id);
  const linked = members.some((m) => m.partnerIds.length > 0 || m.parentIds.some((id) => members.some((p) => p.id === id)));
  const help = members.length === 1 ? words.alone(members[0].name) : !linked ? words.nobodyLinked : null;
  const hasPanel = focused !== undefined || help !== null || conditionStrip !== null;

  // Room for what lies over the tree. The panel is below it, so only the switch and the buttons do.
  const insets = useMemo(
    () => {
      const taller = easyReading ? tokens.space[1] : 0;
      // The hill at the top of the panel comes up over the foot of the tree.
      const foot = hasPanel ? HILL + tokens.space[0] : tokens.space[4];
      return { top: tokens.touch + taller + tokens.space[4], bottom: CONTROLS_ROOM + taller + foot, side: tokens.space[2] };
    },
    [hasPanel, easyReading],
  );

  return (
    <SafeAreaView edges={inTabs ? ['top', 'left', 'right'] : undefined} style={[styles.root, { backgroundColor: c.bg }]}>
      {largeText ? null : (
        <View pointerEvents="none" style={styles.backdrop}>
          <TreeBackdrop width={width} />
        </View>
      )}

      {data === null ? (
        <>
          {heading}
          {error ? (
            <View style={styles.problem}>
              <Text>{words.failed}</Text>
              <Button label={words.retry} icon={RetryIcon} variant="secondary" onPress={reload} />
            </View>
          ) : null}
        </>
      ) : members.length === 0 ? (
        <ScrollView contentContainerStyle={styles.emptyPage}>
          {heading}
          <EmptyFamily words={words} width={width} onAdd={add} />
        </ScrollView>
      ) : view === 'list' ? (
        <TreeList
          foot={tokens.space[5] + UNDER_TABS}
          header={
            <View style={styles.listTop}>
              {heading}
              <View style={styles.listSwitch}>{toggle}</View>
              {conditionStrip === null ? null : <View style={[styles.listPanel, { backgroundColor: c.surface }]}>{conditionStrip}</View>}
              {help === null || members.length === 1 ? null : <Text style={styles.help}>{help}</Text>}
            </View>
          }
          lang={lang}
          members={members}
          onPerson={openPerson}
          selfId={selfId}
          traced={traced}
          words={words}
        />
      ) : (
        <>
          {heading}
          <View style={styles.stage}>
            <TreeCanvas
              // A family of another shape is another tree: it opens and grows again.
              key={data.shape}
              focus={focused ? focus : null}
              grow={grow}
              insets={insets}
              lang={lang}
              members={members}
              onEmpty={() => setFocus(null)}
              onNoSelf={() => toast.show(words.whoIsYou)}
              onPerson={openPerson}
              openAt={openAt}
              selfId={selfId}
              traced={traced}
              words={words}
            />
            <View pointerEvents="box-none" style={styles.overSwitch}>{toggle}</View>
          </View>
          {hasPanel ? (
            <Panel width={width} foot={inTabs ? UNDER_TABS : tokens.space[3]}>
              {focused ? (
                <View style={styles.lit}>
                  <Text variant="label" style={styles.litText}>{words.lit(focused.name)}</Text>
                  <Button label={words.showAll} variant="ghost" onPress={() => setFocus(null)} />
                </View>
              ) : null}
              {conditionStrip}
              {help === null ? null : <Text style={styles.help}>{help}</Text>}
            </Panel>
          ) : null}
        </>
      )}

      <PersonSheet
        lang={lang}
        members={members}
        onAddRelative={(id, link: RelativeLink) => from({ pathname: '/member/edit', params: { relativeOf: id, link } })}
        onChanged={(removedId) => {
          if (removedId !== undefined) setFocus(null);
          reload();
        }}
        onClose={() => setSheetOpen(false)}
        onEdit={(id) => from({ pathname: '/member/edit', params: { id } })}
        onOpenPage={(id) => from(`/member/${encodeURIComponent(id)}`)}
        onThisIsMe={(id) => void thisIsMe(id)}
        person={onSheet}
        selfId={selfId}
        visible={sheetOpen}
      />
    </SafeAreaView>
  );
}

/** The last person there was, so a sheet about someone just removed can still slide away. */
function useKept(person: Member | null): Member | null {
  const last = useRef(person);
  if (person !== null) last.current = person;
  return last.current;
}

type HeadingProps = { words: TreeCopy; line: string | null; onAdd?: () => void; onBack?: () => void };

function Heading({ words, line, onAdd, onBack }: HeadingProps) {
  const { c, icon, largeText } = useTheme();
  return (
    <View style={[styles.header, largeText && styles.headerTall]}>
      {onBack ? (
        <PressableScale accessibilityLabel={words.back} accessibilityRole="button" onPress={onBack} style={styles.back}>
          <BackIcon color={c.accent} size={icon.medium} />
          <Text variant="label" style={{ color: c.accent }}>{words.back}</Text>
        </PressableScale>
      ) : null}
      <View style={[styles.headerRow, largeText && styles.headerTall]}>
        <View style={largeText ? undefined : styles.titles}>
          <Text variant="display" accessibilityRole="header">{words.title}</Text>
          {line === null ? null : <Text variant="caption" muted>{line}</Text>}
        </View>
        {onAdd ? (
          <PressableScale
            accessibilityLabel={words.addMember}
            accessibilityRole="button"
            onPress={onAdd}
            style={[styles.add, { backgroundColor: c.primary }]}
          >
            <AddPersonIcon color={c.onPrimary} size={icon.medium} />
            <Text variant="label" style={{ color: c.onPrimary }}>{largeText ? words.addMember : words.add}</Text>
          </PressableScale>
        ) : null}
      </View>
    </View>
  );
}

const HILL = 14;

/** The ground at the foot of the page, with the conditions on it. */
function Panel({ width, foot, children }: { width: number; foot: number; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={[styles.panel, { backgroundColor: c.surface, paddingBottom: foot }]}>
      <Svg
        accessibilityElementsHidden
        height={HILL}
        importantForAccessibility="no-hide-descendants"
        preserveAspectRatio="none"
        style={styles.hill}
        viewBox={`0 0 360 ${HILL}`}
        width={width}
      >
        <Path d={`M0 11C50 1 110 -1 160 5S290 12 360 2V${HILL}H0Z`} fill={c.surface} />
      </Svg>
      {children}
    </View>
  );
}

const SMALL_FACE = tokens.touch * 1.4;
const BIG_FACE = tokens.touch * 2;

/** Nobody yet: a branch with room on it, and one thing to do. */
function EmptyFamily({ words, width, onAdd }: { words: TreeCopy; width: number; onAdd: () => void }) {
  return (
    <View style={styles.empty} testID="family-empty">
      <Rise index={0}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.faces}>
          <LeafAvatar face={7} quiet size={SMALL_FACE} />
          <LeafAvatar face={2} size={BIG_FACE} />
          <LeafAvatar face={0} quiet size={SMALL_FACE} />
        </View>
        <View style={styles.branch}>
          <Branch width={width} seed={3} />
        </View>
      </Rise>
      <Rise index={1} style={styles.emptyWords}>
        <Text variant="title" accessibilityRole="header" style={styles.centred}>{words.emptyTitle}</Text>
        <Text style={styles.centred}>{words.empty}</Text>
        <Button label={words.addFirst} icon={AddPersonIcon} onPress={onAdd} size="large" />
      </Rise>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0 },
  header: { paddingHorizontal: tokens.space[3], paddingTop: tokens.space[2], paddingBottom: tokens.space[1], gap: tokens.space[0] },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  headerTall: { flexDirection: 'column', alignItems: 'stretch', gap: tokens.space[2] },
  titles: { flex: 1 },
  back: { alignSelf: 'flex-start', minHeight: tokens.touch, flexDirection: 'row', alignItems: 'center', gap: tokens.space[0], paddingRight: tokens.space[2] },
  add: {
    minHeight: tokens.touch,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space[1],
    paddingHorizontal: tokens.space[3],
    ...leafCorner('button'),
  },
  switch: { flexDirection: 'row', gap: tokens.space[1] },
  stage: { flex: 1 },
  overSwitch: { position: 'absolute', top: tokens.space[0], left: tokens.space[3] },
  listTop: { gap: tokens.space[2] },
  listPanel: { marginHorizontal: tokens.space[2], paddingVertical: tokens.space[2], overflow: 'hidden', ...leafCorner('card') },
  listSwitch: { paddingHorizontal: tokens.space[3] },
  panel: { paddingTop: tokens.space[1], gap: tokens.space[2] },
  hill: { position: 'absolute', top: 1 - HILL, left: 0 },
  lit: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', paddingLeft: tokens.space[3] },
  litText: { flexShrink: 1 },
  help: { paddingHorizontal: tokens.space[3] },
  problem: { gap: tokens.space[3], padding: tokens.space[3] },
  emptyPage: { flexGrow: 1, paddingBottom: tokens.space[5] + UNDER_TABS },
  empty: { flexGrow: 1, justifyContent: 'center', gap: tokens.space[4], paddingTop: tokens.space[5] },
  faces: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: tokens.space[2] },
  branch: { marginTop: -tokens.space[2] },
  emptyWords: { gap: tokens.space[3], paddingHorizontal: tokens.space[4] },
  centred: { textAlign: 'center' },
});
