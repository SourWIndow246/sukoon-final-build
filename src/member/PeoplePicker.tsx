import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Member } from '../domain/types';
import { relationLabel, useLang } from '../i18n';
import { aboutLine } from '../family/facts';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { LeafAvatar } from '../ui/art';
import { Button } from '../ui/Button';
import { CheckIcon, CloseIcon, PlusIcon } from '../ui/icons';
import { PressableScale } from '../ui/PressableScale';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import { Choice } from './Choice';
import { Field, TextField } from './Field';
import { memberCopy } from './memberCopy';
import { inLikelyOrder, matching } from './people';

type PeoplePickerProps = {
  label: string;
  hint?: string;
  testID: string;
  /** What the button that opens the list says, which is also the heading of the list. */
  addLabel: string;
  /** Who can be picked. Anyone who would make a loop is already out. */
  options: Member[];
  /** There is nobody else in the app at all, as against nobody who fits. */
  alone: boolean;
  picked: string[];
  onToggle: (id: string) => void;
  /** No more can be picked: the rest of the list cannot be pressed, and this says why. */
  full?: string;
  as: 'parent' | 'partner';
  /** How old the person on the form is, to put the likely ones first. */
  age: number | undefined;
  /** Beside the name of somebody picked, such as "By birth". */
  noteOf?: (id: string) => string;
  /** Above the list, such as which kind of parent is being picked. */
  above?: ReactNode;
  /** Under the ones picked. */
  children?: ReactNode;
};

const FACE = tokens.touch;
/** From this many people the list can be searched. */
const SEARCH_FROM = 8;
/** How many are drawn at once: a whole big family of faces would make the sheet slow to open. */
const PAGE = 24;

/** People already in the app, chosen from a list of their faces. The ones chosen stand on the form itself. */
export function PeoplePicker({ label, hint, testID, addLabel, options, alone, picked, onToggle, full, as, age, noteOf, above, children }: PeoplePickerProps) {
  const { c, icon, easyReading } = useTheme();
  const lang = useLang();
  const words = memberCopy(lang);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [room, setRoom] = useState(PAGE);

  const chosen = options.filter((m) => picked.includes(m.id));
  const found = matching(options, typed, (m) => relationLabel(m.relation, lang));
  const { likely, others } = inLikelyOrder(found, age, as);
  const shownLikely = likely.slice(0, room);
  const shownOthers = others.slice(0, Math.max(0, room - likely.length));

  const close = () => {
    setOpen(false);
    setTyped('');
    setRoom(PAGE);
  };

  const rows = (people: Member[]) =>
    people.map((person) => {
      const selected = picked.includes(person.id);
      return (
        <Choice
          key={person.id}
          label={`${person.name}, ${aboutLine(person, false, lang)}`}
          role="checkbox"
          selected={selected}
          disabled={full !== undefined && !selected}
          onPress={() => onToggle(person.id)}
          style={styles.option}
        >
          <LeafAvatar face={person.face} age={person.age} size={FACE} quiet={full !== undefined && !selected} />
          <View style={styles.words}>
            <Text variant="label">{person.name}</Text>
            <Text variant="caption" muted>
              {selected && noteOf ? noteOf(person.id) : aboutLine(person, false, lang)}
            </Text>
          </View>
          {selected ? <CheckIcon color={c.accent} size={icon.tab} /> : null}
        </Choice>
      );
    });

  return (
    <Field label={label} hint={hint} testID={testID}>
      {chosen.map((person) => (
        <View key={person.id} style={[styles.chosen, { borderColor: c.line }]} testID="picked-person">
          <LeafAvatar face={person.face} age={person.age} size={FACE} />
          <View style={styles.words}>
            <Text variant="label">{person.name}</Text>
            {noteOf ? (
              <Text variant="caption" muted>
                {noteOf(person.id)}
              </Text>
            ) : null}
          </View>
          <PressableScale small accessibilityRole="button" accessibilityLabel={words.take(person.name)} onPress={() => onToggle(person.id)} style={[styles.take, easyReading && styles.takeEasy]}>
            <CloseIcon color={c.text} size={icon.medium} />
          </PressableScale>
        </View>
      ))}
      {children}
      {options.length === 0 ? (
        <Text muted>{alone ? words.nobodyYet : words.nobodyFits}</Text>
      ) : (
        <Button label={addLabel} icon={PlusIcon} variant="secondary" onPress={() => setOpen(true)} />
      )}

      <Sheet visible={open} onClose={close} title={addLabel} testID={`${testID}-sheet`}>
        <View style={styles.sheet}>
          {above}
          {full === undefined ? null : <Text accessibilityLiveRegion="polite">{full}</Text>}
          {options.length < SEARCH_FROM ? null : (
            <TextField accessibilityLabel={words.search} placeholder={words.search} autoCorrect={false} onChangeText={setTyped} value={typed} />
          )}
          {found.length === 0 ? <Text accessibilityLiveRegion="polite">{words.nobodyFound}</Text> : null}
          {likely.length > 0 && others.length > 0 ? (
            <Text variant="label" accessibilityRole="header">
              {words.likely}
            </Text>
          ) : null}
          {rows(shownLikely)}
          {likely.length > 0 && shownOthers.length > 0 ? (
            <Text variant="label" accessibilityRole="header">
              {words.everyoneElse}
            </Text>
          ) : null}
          {rows(shownOthers)}
          {found.length > room ? <Button label={words.showMore} variant="ghost" onPress={() => setRoom((n) => n + PAGE)} /> : null}
          <Button label={words.done} onPress={close} />
        </View>
      </Sheet>
    </Field>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: tokens.space[2] },
  option: {
    minHeight: tokens.touch + tokens.space[2],
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingHorizontal: tokens.space[2],
    paddingVertical: tokens.space[0],
  },
  chosen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingBottom: tokens.space[1],
    borderBottomWidth: tokens.border.hair,
  },
  words: { flex: 1 },
  take: { width: tokens.touch, height: tokens.touch, alignItems: 'center', justifyContent: 'center' },
  takeEasy: { width: tokens.touch + tokens.space[1], height: tokens.touch + tokens.space[1] },
});
