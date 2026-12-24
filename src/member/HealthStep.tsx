import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ALLERGY_SUGGESTIONS, BLOOD_GROUPS, CONDITION_SUGGESTIONS, FAMILY_FLAGS, digitsOnly } from '../domain/memberForm';
import type { MemberKind } from '../domain/types';
import { allergyLabel, conditionLabel, useLang } from '../i18n';
import { withLatinDigits } from '../prescriptions/visitDate';
import { tokens } from '../theme/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { TagInput } from '../ui/TagInput';
import { Text } from '../ui/Text';
import { Chips, Field, TextField } from './Field';
import { FormScroll } from './FormPage';
import { memberCopy } from './memberCopy';
import type { PersonForm } from './personForm';

type HealthStepProps = Pick<
  PersonForm,
  'allergies' | 'conditions' | 'medicines' | 'bloodGroup' | 'familyFlags' | 'height' | 'weight' | 'vaccines'
> & {
  /** Adult or child as it stands. What runs in the family is asked of adults only. */
  kind: MemberKind;
  onChange: (patch: Partial<PersonForm>) => void;
};

const NO_SUGGESTIONS: string[] = [];
const measure = (text: string) => digitsOnly(withLatinDigits(text), true);

/** The list with `item` added, or taken out when it is already there. */
const toggled = (list: string[], item: string) => (list.includes(item) ? list.filter((existing) => existing !== item) : [...list, item]);

/**
 * Step 2: their health, in the order a doctor asks. Every part of it is optional. It keeps still while
 * the first step is typed in: only what it shows can make it draw again.
 */
export const HealthStep = memo(function HealthStep({
  allergies,
  conditions,
  medicines,
  bloodGroup,
  familyFlags,
  height,
  weight,
  vaccines,
  kind,
  onChange,
}: HealthStepProps) {
  const { largeText } = useTheme();
  const lang = useLang();
  const words = memberCopy(lang);
  // Folded away until wanted, unless there is something in it already.
  const [more, setMore] = useState(height !== '' || weight !== '' || vaccines !== '');

  return (
    <FormScroll testID="health-scroll">
      <View>
        <Text accessibilityRole="header" variant="display">
          {words.health}
        </Text>
        <Text>{words.healthLead}</Text>
      </View>

      <Field label={words.allergies} testID="field-allergies">
        <TagInput
          label={words.allergies}
          labelOf={(stored) => allergyLabel(stored, lang)}
          onChange={(next) => onChange({ allergies: next })}
          onDraftChange={(allergyDraft) => onChange({ allergyDraft })}
          suggestions={ALLERGY_SUGGESTIONS}
          value={allergies}
        />
      </Field>

      <Field label={words.conditions} testID="field-conditions">
        <TagInput
          label={words.conditions}
          labelOf={(stored) => conditionLabel(stored, lang)}
          onChange={(next) => onChange({ conditions: next })}
          onDraftChange={(conditionDraft) => onChange({ conditionDraft })}
          suggestions={CONDITION_SUGGESTIONS}
          value={conditions}
        />
      </Field>

      <Field hint={words.medicinesHint} label={words.medicines} testID="field-medicines">
        <TagInput
          label={words.medicines}
          onChange={(next) => onChange({ medicines: next })}
          onDraftChange={(medicineDraft) => onChange({ medicineDraft })}
          suggestions={NO_SUGGESTIONS}
          value={medicines}
        />
      </Field>

      <Field label={words.blood} testID="field-bloodGroup">
        <Chips>
          {BLOOD_GROUPS.map((group) => (
            <Chip key={group} label={group} onPress={() => onChange({ bloodGroup: group })} selected={bloodGroup === group} />
          ))}
          <Chip label={words.dontKnow} onPress={() => onChange({ bloodGroup: undefined })} selected={bloodGroup === undefined} />
        </Chips>
      </Field>

      {kind === 'Adult' ? (
        <Field hint={words.runsHint} label={words.runs} testID="field-familyFlags">
          <Chips>
            {FAMILY_FLAGS.map((flag) => (
              <Chip
                key={flag}
                label={conditionLabel(flag, lang)}
                onPress={() => onChange({ familyFlags: toggled(familyFlags, flag) })}
                selected={familyFlags.includes(flag)}
                tone="kin"
              />
            ))}
          </Chips>
        </Field>
      ) : null}

      {more ? (
        <>
          <View style={largeText ? styles.stack : styles.pair}>
            <Field label={words.height} style={largeText ? null : styles.half} testID="field-height">
              <TextField accessibilityLabel={words.height} keyboardType="decimal-pad" maxLength={5} onChangeText={(text) => onChange({ height: measure(text) })} value={height} />
            </Field>
            <Field label={words.weight} style={largeText ? null : styles.half} testID="field-weight">
              <TextField accessibilityLabel={words.weight} keyboardType="decimal-pad" maxLength={5} onChangeText={(text) => onChange({ weight: measure(text) })} value={weight} />
            </Field>
          </View>
          <Field label={words.vaccines} testID="field-vaccines">
            <TextField accessibilityLabel={words.vaccines} multiline onChangeText={(text) => onChange({ vaccines: text })} value={vaccines} />
          </Field>
        </>
      ) : (
        <Button label={words.more} hint={words.moreHint} onPress={() => setMore(true)} variant="secondary" />
      )}
    </FormScroll>
  );
});

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: tokens.space[2] },
  stack: { gap: tokens.space[4] },
  half: { flex: 1 },
});
