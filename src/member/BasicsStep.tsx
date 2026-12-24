import { useRef, useState, type Ref, type RefObject } from 'react';
import { StyleSheet, View, type ScrollViewInstance, type TextInputInstance } from 'react-native';

import { GENDERS, QUICK_RELATIONS, digitsOnly } from '../domain/memberForm';
import type { Gender, Member, MemberKind, ParentKind } from '../domain/types';
import { treeCopy } from '../family/treeCopy';
import { genderLabel, kindLabel, relationLabel, useLang } from '../i18n';
import { withLatinDigits } from '../prescriptions/visitDate';
import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Text } from '../ui/Text';
import { AGE_MODES, type AgeEntry } from './age';
import { FacePicker } from './FacePicker';
import { Chips, Field, TextField } from './Field';
import { FormScroll } from './FormPage';
import { memberCopy } from './memberCopy';
import { ParentKindChips, ParentPicker } from './ParentPicker';
import { PeoplePicker } from './PeoplePicker';
import { MORE_RELATIONS, storedRelation } from './relations';
import type { PersonForm } from './personForm';

type BasicsStepProps = {
  form: PersonForm;
  onChange: (patch: Partial<PersonForm>) => void;
  /** The heading, and under it a line about whom they are being added beside. */
  title: string;
  lead: string | null;
  /** What is wrong, by field (`name`, `age`, `ageMonths`, `bornOn`). Empty until the person has tried to go on. */
  errors: Record<string, string>;
  /** Worked out from the rest until it is chosen by hand. */
  face: number;
  gender: Gender | undefined;
  relation: string;
  /** Adult or child, by the same settled age as `age`. */
  kind: MemberKind;
  /** How old they are, once it has been typed: it waits for the last digit, so 72 is never a child for a moment. */
  age: number | undefined;
  onAgeSettled: () => void;
  /** The birth date filled in does not agree with the age given, and will not be saved. */
  birthLeftOut: boolean;
  /** The relations to offer first. */
  likely: string[];
  /** Somebody else is already "Me". */
  meTaken: boolean;
  parentOptions: Member[];
  partnerOptions: Member[];
  /** Nobody else is in the app. */
  alone: boolean;
  /** When they are being added as a parent: which kinds there is room for. */
  asParent: ParentKind[] | null;
  scrollRef: Ref<ScrollViewInstance>;
  /** Where the age field is, so a problem with it can be brought into view. */
  onAgeTop: (y: number) => void;
};

const sameWords = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Makes the keyboard's own key say Next and go to that box, when there is one. */
const nextKey = (box: RefObject<TextInputInstance | null> | undefined) =>
  box === undefined ? {} : ({ returnKeyType: 'next', submitBehavior: 'submit', onSubmitEditing: () => box.current?.focus() } as const);
const digits = (text: string) => digitsOnly(withLatinDigits(text));

type DatePartProps = {
  label: string;
  value: string;
  length: number;
  onChange: (text: string) => void;
  onBlur: () => void;
  invalid: boolean;
  ref: Ref<TextInputInstance>;
  /** The box the keyboard's Next key goes to; the last one has none. */
  next?: RefObject<TextInputInstance | null>;
};

/** A number box with its name over it, for a part of a birth date. */
function DatePart({ label, value, length, onChange, onBlur, invalid, ref, next }: DatePartProps) {
  return (
    <View style={length === 4 ? styles.year : styles.part}>
      <Text variant="caption">{label}</Text>
      <TextField
        ref={ref}
        accessibilityLabel={label}
        invalid={invalid}
        keyboardType="number-pad"
        maxLength={length}
        onBlur={onBlur}
        onChangeText={(text) => onChange(digits(text))}
        {...nextKey(next)}
        value={value}
      />
    </View>
  );
}

/** Step 1: who they are and who they belong with. Only the name and the age are needed. */
export function BasicsStep(props: BasicsStepProps) {
  const { form, onChange, title, lead, errors, face, gender, relation, kind, age, onAgeSettled, likely, meTaken } = props;
  const { c, largeText } = useTheme();
  const lang = useLang();
  const words = memberCopy(lang);
  const ageBox = useRef<TextInputInstance>(null);
  const dayBox = useRef<TextInputInstance>(null);
  const monthBox = useRef<TextInputInstance>(null);
  const yearBox = useRef<TextInputInstance>(null);

  const quick = [...new Set([...likely, ...QUICK_RELATIONS])].filter((word) => word !== 'Self' || !meTaken || relation === 'Self');
  const rest = MORE_RELATIONS.filter((word) => !quick.includes(word));
  // Somebody whose relation is behind "More" opens with it in view.
  const [more, setMore] = useState(() => rest.some((word) => sameWords(word, relation)));

  // The box says the relation in the app's language, but never changes a word while it is being typed.
  const [typedRelation, setTypedRelation] = useState<string | null>(null);
  const setRelation = (word: string, typed: boolean) => {
    setTypedRelation(typed ? word : null);
    // Somebody else may be "Me" already; the word is then only a word.
    const stored = typed ? storedRelation(word, lang) : word;
    onChange({ relation: stored === 'Self' && meTaken ? word : stored });
  };

  const ageError = errors.age ?? errors.ageMonths ?? errors.bornOn;
  const setAge = (patch: Partial<AgeEntry>) => onChange({ age: { ...form.age, ...patch } });
  const { mode } = form.age;
  const asYears = mode === 'years' || (mode === 'birth' && form.passedAway);
  const other: MemberKind = kind === 'Adult' ? 'Child' : 'Adult';

  const relationChip = (word: string) => (
    <Chip key={word} label={relationLabel(word, lang)} onPress={() => setRelation(word, false)} selected={sameWords(relation, word)} />
  );

  return (
    <FormScroll scrollRef={props.scrollRef} testID="basics-scroll">
      <View style={styles.heading}>
        <Text accessibilityRole="header" variant="display">
          {title}
        </Text>
        {lead === null ? null : (
          <>
            <Text>{lead}</Text>
            <Text variant="caption" muted>
              {words.needed}
            </Text>
          </>
        )}
      </View>

      <View style={largeText ? styles.stack : styles.who}>
        <FacePicker face={face} age={age} onChange={(picked) => onChange({ face: picked })} />
        <Field error={errors.name} label={words.name} style={largeText ? null : styles.fill} testID="field-name">
          <TextField
            accessibilityLabel={words.name}
            autoCapitalize="words"
            autoCorrect={false}
            invalid={errors.name !== undefined}
            onChangeText={(name) => onChange({ name })}
            {...nextKey(mode === 'birth' && !asYears ? dayBox : ageBox)}
            value={form.name}
          />
        </Field>
      </View>

      <View onLayout={(event) => props.onAgeTop(event.nativeEvent.layout.y)}>
        <Field error={ageError} label={form.passedAway ? words.livedTo : words.age} testID="field-age">
          <Chips>
            {AGE_MODES.map((option) => (
              <Chip
                key={option}
                label={words.ageMode[option]}
                onPress={() => setAge({ mode: option })}
                selected={mode === option}
              />
            ))}
          </Chips>
          {asYears ? (
            <TextField
              ref={ageBox}
              accessibilityLabel={form.passedAway ? words.livedTo : words.age}
              invalid={ageError !== undefined}
              keyboardType="number-pad"
              maxLength={3}
              onBlur={onAgeSettled}
              onChangeText={(text) => setAge({ years: digits(text) })}
              placeholder={words.inYears}
              {...nextKey(mode === 'birth' ? dayBox : undefined)}
              value={form.age.years}
            />
          ) : null}
          {mode === 'months' ? (
            <TextField
              ref={ageBox}
              accessibilityLabel={words.age}
              invalid={ageError !== undefined}
              keyboardType="number-pad"
              maxLength={2}
              onBlur={onAgeSettled}
              onChangeText={(text) => setAge({ months: digits(text) })}
              placeholder={words.inMonths}
              value={form.age.months}
            />
          ) : null}
          {mode === 'birth' ? (
            <>
              <View style={largeText ? styles.stack : styles.date}>
                <DatePart ref={dayBox} next={monthBox} label={words.day} length={2} value={form.age.day} onChange={(day) => setAge({ day })} onBlur={onAgeSettled} invalid={errors.bornOn !== undefined} />
                <DatePart ref={monthBox} next={yearBox} label={words.month} length={2} value={form.age.month} onChange={(month) => setAge({ month })} onBlur={onAgeSettled} invalid={errors.bornOn !== undefined} />
                <DatePart ref={yearBox} label={words.year} length={4} value={form.age.year} onChange={(year) => setAge({ year })} onBlur={onAgeSettled} invalid={errors.bornOn !== undefined} />
              </View>
              <Text variant="caption" muted>
                {words.birthHint}
              </Text>
            </>
          ) : null}
          {props.birthLeftOut ? <Text accessibilityLiveRegion="polite">{words.birthLeftOut}</Text> : null}
        </Field>
      </View>

      {/* Never asked of the person holding the phone. It waits while the relation is typed, so the box does not move. */}
      {relation === 'Self' && typedRelation === null && !form.passedAway ? null : (
        <Field hint={words.memoryHint} label={words.memory} testID="field-memory">
          <Chips>
            <Chip label={treeCopy(lang).inMemory} onPress={() => onChange({ passedAway: !form.passedAway })} selected={form.passedAway} />
          </Chips>
        </Field>
      )}

      <Field label={words.relation} testID="field-relation">
        <Chips>
          {quick.map(relationChip)}
          {more ? rest.map(relationChip) : null}
        </Chips>
        {more ? null : <Button label={words.moreRelations} onPress={() => setMore(true)} variant="ghost" />}
        <TextField accessibilityLabel={words.relation} onBlur={() => setTypedRelation(null)} onChangeText={(text) => setRelation(text, true)} placeholder={words.relationOwn} value={typedRelation ?? relationLabel(relation, lang)} />
      </Field>

      <Field label={words.gender} testID="field-gender">
        <Chips>
          {GENDERS.map((option) => (
            <Chip
              key={option}
              label={genderLabel(option, lang)}
              onPress={() => onChange({ gender: option })}
              selected={gender === option}
            />
          ))}
        </Chips>
      </Field>

      <View style={[styles.family, { backgroundColor: c.surface }]}>
        {props.asParent === null ? null : (
          <Field label={words.howRelated} testID="field-asParent">
            <ParentKindChips kind={form.asParent} open={props.asParent} onChange={(asParent) => onChange({ asParent })} />
          </Field>
        )}
        <ParentPicker
          options={props.parentOptions}
          alone={props.alone}
          links={form}
          age={age}
          onChange={(links) => onChange(links)}
        />
        {/* A child is not asked, but a partner already picked is always there to be seen and taken off. */}
        {kind === 'Child' && form.partnerIds.length === 0 ? null : (
          <PeoplePicker
            label={words.partner}
            testID="field-partners"
            addLabel={words.addPartner}
            options={props.partnerOptions}
            alone={props.alone}
            picked={form.partnerIds}
            onToggle={(id) =>
              onChange({ partnerIds: form.partnerIds.includes(id) ? form.partnerIds.filter((p) => p !== id) : [...form.partnerIds, id] })
            }
            as="partner"
            age={age}
          />
        )}
      </View>

      {form.passedAway ? null : (
        <View style={styles.kind} testID="field-kind">
          <Text variant="caption" muted>
            {words.kind}
          </Text>
          <View style={styles.kindRow}>
            <Text variant="label">{kindLabel(kind, lang)}</Text>
            <Button label={other === 'Adult' ? words.toAdult : words.toChild} onPress={() => onChange({ kind: other })} variant="ghost" />
          </View>
        </View>
      )}
    </FormScroll>
  );
}

const styles = StyleSheet.create({
  heading: { gap: tokens.space[0] },
  who: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[3] },
  stack: { gap: tokens.space[2] },
  fill: { flex: 1 },
  date: { flexDirection: 'row', gap: tokens.space[1] },
  part: { flex: 1 },
  year: { flex: 1.5 },
  family: { gap: tokens.space[4], padding: tokens.space[3], ...leafCorner('card') },
  kind: { gap: tokens.space[0] },
  kindRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tokens.space[1] },
});
