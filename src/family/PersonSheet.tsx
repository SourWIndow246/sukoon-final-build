import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useDb } from '../db/DbProvider';
import { listCheckins } from '../db/checkins';
import { getMember, removeMember, saveMember } from '../db/members';
import { listPrescriptions } from '../db/prescriptions';
import { PARENTS_MAX, STEP_PARENTS_MAX } from '../domain/family';
import type { Lang, Member } from '../domain/types';
import { TextField } from '../member/Field';
import { deletePhotos } from '../prescriptions/photos';
import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { LeafAvatar } from '../ui/art/LeafAvatar';
import { Button } from '../ui/Button';
import { ChildIcon, EditIcon, ForwardIcon, ParentIcon, PartnerIcon, SiblingIcon, TrashIcon, type SukoonIcon } from '../ui/icons';
import { PressableScale } from '../ui/PressableScale';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { aboutLine, healthSentences, historyLost, linkSentences } from './facts';
import { isRemoveWord, treeCopy } from './treeCopy';

/** How a new person is related to the one whose sheet is open. The person form reads exactly these. */
export type RelativeLink = 'parent' | 'partner' | 'sibling' | 'child';

type PersonSheetProps = {
  visible: boolean;
  /** Stays set while the sheet slides away. */
  person: Member | null;
  members: Member[];
  selfId: string | null;
  lang: Lang;
  onClose: () => void;
  onOpenPage: (id: string) => void;
  onEdit: (id: string) => void;
  onAddRelative: (id: string, link: RelativeLink) => void;
  onThisIsMe: (id: string) => void;
  /** Somebody was removed, or is now kept in our memory: read the family again. */
  onChanged: (removedId?: string) => void;
};

/** What can be done for one person: open their page, add a relative beside them, edit, or take them out. */
export function PersonSheet(props: PersonSheetProps) {
  const { visible, person, lang, onClose } = props;
  const words = treeCopy(lang);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);

  // Each person's sheet starts at the beginning.
  useEffect(() => {
    if (visible) setRemoving(false);
  }, [visible, person?.id]);

  // The second tap of a shaky double tap lands on the dimmed page behind a sheet that has only just come.
  const openedAt = useRef(0);
  useEffect(() => {
    if (visible) openedAt.current = Date.now();
  }, [visible, person?.id]);
  const close = () => {
    if (Date.now() - openedAt.current > tokens.motion.slow) onClose();
  };

  if (person === null) return null;
  return (
    <Sheet
      visible={visible}
      onClose={close}
      dismissable={!busy}
      title={removing ? words.removeTitle(person.name) : person.name}
      testID="person-sheet"
    >
      {removing ? (
        <RemovePerson {...props} person={person} busy={busy} setBusy={setBusy} onBack={() => setRemoving(false)} />
      ) : (
        <About {...props} person={person} onRemove={() => setRemoving(true)} />
      )}
    </Sheet>
  );
}

const FACE = tokens.touch * 1.75;

function About({
  person, members, selfId, lang, onOpenPage, onEdit, onAddRelative, onThisIsMe, onRemove,
}: PersonSheetProps & { person: Member; onRemove: () => void }) {
  const words = treeCopy(lang);
  const { largeText } = useTheme();
  const kinds = person.parentIds.filter((id) => members.some((m) => m.id === id)).map((id) => person.parentKinds[id] ?? 'birth');
  const birth = kinds.filter((kind) => kind === 'birth').length;
  const parentsFull = birth >= PARENTS_MAX && kinds.length - birth >= STEP_PARENTS_MAX;
  const noParents = kinds.length === 0;

  const link = (kind: RelativeLink, icon: SukoonIcon, label: string, disabled = false) => (
    <RelativeTile icon={icon} label={label} spoken={words.addFor(label, person.name)} disabled={disabled} onPress={() => onAddRelative(person.id, kind)} />
  );

  return (
    <View style={styles.sheet}>
      <View style={styles.head}>
        <LeafAvatar face={person.face} age={person.age} size={FACE} />
        <View style={styles.facts}>
          <Text variant="label">{aboutLine(person, person.id === selfId, lang)}</Text>
          {[...linkSentences(person, members, lang), ...healthSentences(person, lang)].map((sentence) => (
            <Text key={sentence} variant="caption">{sentence}</Text>
          ))}
        </View>
      </View>

      <View style={[styles.row, largeText && styles.column]}>
        <Button label={words.openPage} icon={ForwardIcon} onPress={() => onOpenPage(person.id)} style={!largeText && styles.wide} />
        <Button label={words.edit} icon={EditIcon} variant="secondary" onPress={() => onEdit(person.id)} style={!largeText && styles.grow} />
      </View>
      {selfId === null ? <Button label={words.thisIsMe} variant="secondary" onPress={() => onThisIsMe(person.id)} /> : null}

      <View style={styles.group}>
        <Text variant="label" accessibilityRole="header">{words.addRelative}</Text>
        <View style={styles.tiles}>
          {link('parent', ParentIcon, words.parent, parentsFull)}
          {link('partner', PartnerIcon, words.partnerLink)}
          {link('sibling', SiblingIcon, words.sibling, noParents)}
          {link('child', ChildIcon, words.child)}
        </View>
        {noParents ? <Text variant="caption">{words.parentFirst}</Text> : null}
        {parentsFull ? <Text variant="caption">{words.parentsFull}</Text> : null}
      </View>

      <Button label={words.remove} icon={TrashIcon} variant="ghost" onPress={onRemove} />
    </View>
  );
}

function RelativeTile({ icon: Icon, label, spoken, disabled, onPress }: { icon: SukoonIcon; label: string; spoken: string; disabled: boolean; onPress: () => void }) {
  const { c, icon, largeText } = useTheme();
  return (
    <PressableScale
      accessibilityLabel={spoken}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.tile,
        largeText && styles.tileWide,
        { backgroundColor: c.bg, borderColor: disabled ? c.line : c.outline, borderStyle: disabled ? 'solid' : 'dashed' },
      ]}
    >
      <Icon color={disabled ? c.textMuted : c.accent} size={icon.tab} />
      <Text variant="label" style={[styles.tileLabel, disabled && { color: c.textMuted }]}>{label}</Text>
    </PressableScale>
  );
}

function RemovePerson({
  person, members, lang, busy, setBusy, onBack, onClose, onChanged,
}: PersonSheetProps & { person: Member; busy: boolean; setBusy: (busy: boolean) => void; onBack: () => void }) {
  const db = useDb();
  const toast = useToast();
  const words = treeCopy(lang);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [goes, setGoes] = useState<{ checkins: number; prescriptions: number } | 'unknown' | null>(null);

  useEffect(() => {
    let live = true;
    Promise.all([listCheckins(db, { memberId: person.id }), listPrescriptions(db, person.id)]).then(
      ([checkins, prescriptions]) => live && setGoes({ checkins: checkins.length, prescriptions: prescriptions.length }),
      () => live && setGoes('unknown'), // never "nothing": they may have years of records
    );
    return () => {
      live = false;
    };
  }, [db, person.id]);

  async function work(what: () => Promise<void>, failed: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await what();
    } catch {
      setError(failed); // in the sheet itself: a toast would be behind it
    } finally {
      setBusy(false);
    }
  }

  const remove = () =>
    work(async () => {
      const photos = await removeMember(db, person.id);
      deletePhotos(photos); // they belong to nobody now
      onChanged(person.id);
      onClose();
      toast.show(words.removed(person.name), 'success');
    }, words.removeFailed(person.name));

  const keep = () =>
    work(async () => {
      const now = await getMember(db, person.id);
      if (now !== null) await saveMember(db, { ...now, passedAway: true });
      onChanged();
      onClose();
      toast.show(words.kept(person.name), 'success');
    }, words.notSaved);

  return (
    <View style={styles.sheet}>
      {person.passedAway ? null : (
        <View style={styles.group}>
          <Text variant="label">{words.diedTitle}</Text>
          <Text>{words.diedWhat}</Text>
          <Button label={words.diedKeep} variant="secondary" disabled={busy} onPress={() => void keep()} />
        </View>
      )}
      <View style={styles.group}>
        {goes === null ? null : <Text>{goes === 'unknown' ? words.removeAll : words.removeWhat(goes.checkins, goes.prescriptions)}</Text>}
        {historyLost(person.id, members).map((lost) => (
          <Text key={lost.name}>{words.historyLost(lost.name, lost.relatives)}</Text>
        ))}
        <Text variant="label">{words.typeWord}</Text>
        <TextField
          accessibilityLabel={words.typeWord}
          autoCapitalize="characters"
          autoCorrect={false}
          onChangeText={setTyped}
          value={typed}
        />
      </View>
      {error === null ? null : <Text accessibilityLiveRegion="polite">{error}</Text>}
      <Button label={words.yesRemove} icon={TrashIcon} variant="danger" loading={busy} disabled={goes === null || !isRemoveWord(typed, lang)} onPress={() => void remove()} />
      <Button label={words.noRemove} variant="secondary" disabled={busy} onPress={onBack} />
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: tokens.space[3] },
  head: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[3] },
  facts: { flex: 1, gap: tokens.space[0] / 2 },
  row: { flexDirection: 'row', gap: tokens.space[1] },
  column: { flexDirection: 'column' },
  wide: { flexGrow: 2, flexShrink: 1 },
  grow: { flexGrow: 1, flexShrink: 1 },
  group: { gap: tokens.space[1] },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: tokens.touch + tokens.space[1],
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[1],
    paddingHorizontal: tokens.space[2],
    paddingVertical: tokens.space[1],
    borderWidth: tokens.border.strong,
    ...leafCorner('chip'),
  },
  tileWide: { flexBasis: '100%' },
  tileLabel: { flexShrink: 1 },
});
