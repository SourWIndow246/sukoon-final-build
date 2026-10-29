import { ScrollView, StyleSheet, View } from 'react-native';

import {
  ALLERGY_SUGGESTIONS,
  BLOOD_GROUPS,
  CONDITION_SUGGESTIONS,
  FAMILY_FLAGS,
  digitsOnly,
} from '../domain/memberForm';
import type { Member, MemberKind } from '../domain/types';
import { tokens } from '../theme/tokens';
import { Chip } from '../ui/Chip';
import { TagInput } from '../ui/TagInput';
import { Chips, Field, TextField } from './Field';
import { ParentPicker } from './ParentPicker';

type HealthStepProps = {
  values: Partial<Member>;
  heightText: string;
  weightText: string;
  /** Adult or child as it stands. Family flags are asked of adults only. */
  kind: MemberKind;
  /** People who can be picked as parents. */
  parentOptions: Member[];
  /** Ids of the parents picked so far. */
  parentIds: string[];
  onChange: (patch: Partial<Member>) => void;
  onHeightText: (text: string) => void;
  onWeightText: (text: string) => void;
};

const DONT_KNOW = "Don't know";

/** "heart disease" becomes "Heart disease" on the chip. The stored word is unchanged. */
const capitalised = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The list with `item` added, or taken out when it is already there. */
const toggled = (list: string[], item: string) =>
  list.includes(item) ? list.filter((existing) => existing !== item) : [...list, item];

/** Step 2: health background. Every part of it is optional. */
export function HealthStep({
  values,
  heightText,
  weightText,
  kind,
  parentOptions,
  parentIds,
  onChange,
  onHeightText,
  onWeightText,
}: HealthStepProps) {
  const familyFlags = values.familyFlags ?? [];

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.pair}>
        <Field label="Height (cm)" style={styles.half} testID="field-height">
          <TextField
            accessibilityLabel="Height (cm)"
            keyboardType="number-pad"
            maxLength={5}
            onChangeText={(text) => onHeightText(digitsOnly(text, true))}
            value={heightText}
          />
        </Field>
        <Field label="Weight (kg)" style={styles.half} testID="field-weight">
          <TextField
            accessibilityLabel="Weight (kg)"
            keyboardType="decimal-pad"
            maxLength={5}
            onChangeText={(text) => onWeightText(digitsOnly(text, true))}
            value={weightText}
          />
        </Field>
      </View>

      <Field label="Blood group" testID="field-bloodGroup">
        <Chips>
          {BLOOD_GROUPS.map((group) => (
            <Chip
              key={group}
              label={group}
              onPress={() => onChange({ bloodGroup: group })}
              selected={values.bloodGroup === group}
            />
          ))}
          <Chip
            label={DONT_KNOW}
            onPress={() => onChange({ bloodGroup: undefined })}
            selected={values.bloodGroup === undefined}
          />
        </Chips>
      </Field>

      <Field label="Health conditions" testID="field-conditions">
        <TagInput
          label="Health condition"
          onChange={(conditions) => onChange({ conditions })}
          suggestions={CONDITION_SUGGESTIONS}
          value={values.conditions ?? []}
        />
      </Field>

      <Field label="Allergies" testID="field-allergies">
        <TagInput
          label="Allergy"
          onChange={(allergies) => onChange({ allergies })}
          suggestions={ALLERGY_SUGGESTIONS}
          value={values.allergies ?? []}
        />
      </Field>

      <Field label="Medicines" testID="field-medicines">
        <TagInput
          label="Medicine"
          onChange={(medicines) => onChange({ medicines })}
          suggestions={[]}
          value={values.medicines ?? []}
        />
      </Field>

      <Field label="Vaccination notes" testID="field-vaccines">
        <TextField
          accessibilityLabel="Vaccination notes"
          multiline
          onChangeText={(vaccines) => onChange({ vaccines })}
          value={values.vaccines ?? ''}
        />
      </Field>

      {kind === 'Adult' ? (
        <Field hint="Tap any that run in their family." label="Runs in the family" testID="field-familyFlags">
          <Chips>
            {FAMILY_FLAGS.map((flag) => (
              <Chip
                key={flag}
                label={capitalised(flag)}
                onPress={() => onChange({ familyFlags: toggled(familyFlags, flag) })}
                selected={familyFlags.includes(flag)}
              />
            ))}
          </Chips>
        </Field>
      ) : null}

      <ParentPicker
        onChange={(ids) => onChange({ parentIds: ids })}
        options={parentOptions}
        selected={parentIds}
      />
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
  pair: { flexDirection: 'row', gap: tokens.space[2] },
  half: { flex: 1 },
});
