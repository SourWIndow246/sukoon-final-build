import { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Keyboard, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useDb } from '../db/DbProvider';
import { saveMember } from '../db/members';
import {
  kindFor,
  parentChoices,
  textsOf,
  toMember,
  validateBasics,
  withNumbers,
  type NumberTexts,
} from '../domain/memberForm';
import type { Member } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { KeyboardAware } from '../ui/KeyboardAware';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { BasicsStep } from './BasicsStep';
import { HealthStep } from './HealthStep';
import { StepDots } from './StepDots';
import { StepPager } from './StepPager';

type MemberEditorProps = {
  /** The person being edited, or null to add someone new. */
  existing: Member | null;
  /** Everyone in the app now, to choose parents from. */
  members: Member[];
  /** Leave the editor: back to where it was opened from. */
  onClose: () => void;
};

const STEP_TITLES = ['The basics', 'Health background'];

/**
 * The add / edit form in two steps. Only the name and age are needed; "Save" is on both steps, so
 * a person can stop after the first. Holds everything typed so far, checks the basics before
 * going on or saving, and writes the member to the phone.
 */
export function MemberEditor({ existing, members, onClose }: MemberEditorProps) {
  const { c } = useTheme();
  const db = useDb();
  const toast = useToast();

  // What has been typed. The three number fields stay as text, so "6." is fine on the way to "6.5".
  const [values, setValues] = useState<Partial<Member>>(existing ?? {});
  const [texts, setTexts] = useState<NumberTexts>(() => textsOf(existing ?? undefined));
  // Whether Adult or Child was tapped. Until then it follows the age (see kindFor).
  const [kindTouched, setKindTouched] = useState(false);
  const [step, setStep] = useState(0);
  // Complaints stay hidden until the user first tries to go on, then follow every keystroke.
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // State would still read false for a second tap in the same moment; a ref does not.
  const busy = useRef(false);
  const basicsScroll = useRef<ScrollViewInstance>(null);

  const form = withNumbers(values, texts);
  const kind = kindFor(form, existing ?? undefined, kindTouched);
  const errors = showErrors ? validateBasics(form) : {};

  const parentOptions = useMemo(() => parentChoices(existing?.id, members), [existing, members]);
  // A saved parent who can no longer be picked (it would make a loop) is quietly let go.
  const parentIds = (values.parentIds ?? []).filter((id) => parentOptions.some((option) => option.id === id));

  function change(patch: Partial<Member>) {
    if (patch.kind !== undefined) setKindTouched(true);
    setValues((current) => ({ ...current, ...patch }));
  }

  function goTo(next: number) {
    Keyboard.dismiss();
    setStep(next);
  }

  // The phone's back button steps back through the form before it closes it.
  useEffect(() => {
    if (step === 0) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      goTo(0);
      return true;
    });
    return () => subscription.remove();
  }, [step]);

  /** True when the basics are fine. Otherwise shows what is wrong, back at the top of step 1. */
  function basicsAreFine(): boolean {
    if (Object.keys(validateBasics(form)).length === 0) return true;
    setShowErrors(true);
    goTo(0);
    basicsScroll.current?.scrollTo({ y: 0, animated: false });
    return false;
  }

  function next() {
    if (basicsAreFine()) goTo(1);
  }

  async function save() {
    if (busy.current || !basicsAreFine()) return;
    busy.current = true;
    setSaving(true);
    setSaveFailed(false);
    try {
      await saveMember(db, toMember({ ...form, kind, parentIds }, existing ?? undefined));
    } catch {
      busy.current = false;
      setSaving(false);
      setSaveFailed(true);
      return;
    }
    toast.show(existing ? 'Saved' : 'Profile ready. Add a report, or skip for now.');
    onClose();
  }

  return (
    // Not the kit's Screen: that pads its content, and the steps must slide edge to edge. The whole
    // editor shrinks above the keyboard, so the footer and the field being typed in stay in view.
    <KeyboardAware style={{ backgroundColor: c.bg }} testID="member-editor-keyboard">
      <SafeAreaView style={[styles.root, { backgroundColor: c.bg }]}>
        <View style={styles.header}>
          <Text accessibilityRole="header" variant="display">
            A little about your loved one
          </Text>
          <View style={styles.progress}>
            {/* A live region, so a screen reader says the new step out loud as the form moves on. */}
            <Text accessibilityLiveRegion="polite" style={styles.stepName} variant="label">
              {`Step ${step + 1} of 2 · ${STEP_TITLES[step]}`}
            </Text>
            <StepDots count={STEP_TITLES.length} step={step} />
          </View>
        </View>

        <StepPager step={step}>
          <BasicsStep
            ageText={texts.age}
            errors={errors}
            kind={kind}
            onAgeText={(age) => setTexts((current) => ({ ...current, age }))}
            onChange={change}
            scrollRef={basicsScroll}
            values={values}
          />
          <HealthStep
            heightText={texts.height}
            kind={kind}
            onChange={change}
            onHeightText={(height) => setTexts((current) => ({ ...current, height }))}
            onWeightText={(weight) => setTexts((current) => ({ ...current, weight }))}
            parentIds={parentIds}
            parentOptions={parentOptions}
            values={values}
            weightText={texts.weight}
          />
        </StepPager>

        <View style={[styles.footer, { borderTopColor: c.line }]}>
          {saveFailed ? (
            <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={{ color: c.red }}>
              We could not save. Please try again.
            </Text>
          ) : null}
          <View style={styles.actions}>
            {step === 0 ? (
              <>
                <Button label="Save" loading={saving} onPress={() => void save()} style={styles.action} variant="secondary" />
                <Button label="Next" onPress={next} style={styles.action} />
              </>
            ) : (
              <>
                <Button label="Back" onPress={() => goTo(0)} style={styles.action} variant="secondary" />
                <Button label="Save" loading={saving} onPress={() => void save()} style={styles.action} />
              </>
            )}
          </View>
        </View>
      </SafeAreaView>
    </KeyboardAware>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { gap: tokens.space[1], paddingHorizontal: tokens.space[3], paddingTop: tokens.space[3] },
  progress: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: tokens.space[2] },
  stepName: { flex: 1 },
  footer: {
    gap: tokens.space[1],
    paddingHorizontal: tokens.space[3],
    paddingVertical: tokens.space[2],
    borderTopWidth: tokens.border.hair,
  },
  actions: { flexDirection: 'row', gap: tokens.space[2] },
  action: { flex: 1 },
});
