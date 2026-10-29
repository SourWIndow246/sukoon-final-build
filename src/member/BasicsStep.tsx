import type { Ref } from 'react';
import { ScrollView, StyleSheet, type ScrollViewInstance } from 'react-native';

import { GENDERS, KINDS, QUICK_RELATIONS, digitsOnly } from '../domain/memberForm';
import type { Member, MemberKind } from '../domain/types';
import { tokens } from '../theme/tokens';
import { Chip } from '../ui/Chip';
import { FacePicker } from './FacePicker';
import { Chips, Field, TextField } from './Field';

type BasicsStepProps = {
  /** The face, name, gender, relation and (if the user chose one) kind typed so far. */
  values: Partial<Member>;
  ageText: string;
  /** Adult or child as it stands: the user's choice, or the one the age suggests. */
  kind: MemberKind;
  /** What is wrong, by field (`name`, `age`). Empty until the user has tried to go on. */
  errors: Record<string, string>;
  onChange: (patch: Partial<Member>) => void;
  onAgeText: (text: string) => void;
  /** Lets the editor scroll back to the top so an error under the name is in view. */
  scrollRef: Ref<ScrollViewInstance>;
};

const sameWords = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Step 1: who they are. Only the name and the age are needed; everything else has an answer ready. */
export function BasicsStep({ values, ageText, kind, errors, onChange, onAgeText, scrollRef }: BasicsStepProps) {
  const relation = values.relation ?? '';

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" ref={scrollRef}>
      <FacePicker face={values.face ?? 0} onChange={(face) => onChange({ face })} />

      <Field error={errors.name} label="Name" testID="field-name">
        <TextField
          accessibilityLabel="Name"
          autoCapitalize="words"
          autoCorrect={false}
          invalid={errors.name !== undefined}
          onChangeText={(name) => onChange({ name })}
          value={values.name ?? ''}
        />
      </Field>

      <Field error={errors.age} label="Age" testID="field-age">
        <TextField
          accessibilityLabel="Age"
          invalid={errors.age !== undefined}
          keyboardType="number-pad"
          maxLength={3}
          onChangeText={(text) => onAgeText(digitsOnly(text))}
          placeholder="In years"
          value={ageText}
        />
      </Field>

      <Field label="Gender" testID="field-gender">
        <Chips>
          {GENDERS.map((gender) => (
            <Chip key={gender} label={gender} onPress={() => onChange({ gender })} selected={values.gender === gender} />
          ))}
        </Chips>
      </Field>

      <Field label="Relation" testID="field-relation">
        <TextField
          accessibilityLabel="Relation"
          onChangeText={(text) => onChange({ relation: text })}
          placeholder="Or type your own"
          value={relation}
        />
        <Chips>
          {QUICK_RELATIONS.map((quick) => (
            <Chip
              key={quick}
              label={quick}
              onPress={() => onChange({ relation: quick })}
              selected={sameWords(relation, quick)}
            />
          ))}
        </Chips>
      </Field>

      <Field label="Adult or child" testID="field-kind">
        <Chips>
          {KINDS.map((option) => (
            <Chip key={option} label={option} onPress={() => onChange({ kind: option })} selected={kind === option} />
          ))}
        </Chips>
      </Field>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: tokens.space[4],
    paddingHorizontal: tokens.space[3],
    paddingTop: tokens.space[2],
    paddingBottom: tokens.space[4],
  },
});
