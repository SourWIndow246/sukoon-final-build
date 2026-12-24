import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { useDb } from '../db/DbProvider';
import { saveMember, saveParentOf } from '../db/members';
import { selfMember } from '../domain/family';
import { kindFor, parentChoices, partnerChoices, toMember, validateBasics } from '../domain/memberForm';
import type { Member } from '../domain/types';
import { useLang } from '../i18n';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { birthLeftOut } from './age';
import { BasicsStep } from './BasicsStep';
import { Problem } from './Field';
import { FormPage, LeaveSheet } from './FormPage';
import { formCopy } from './formCopy';
import { HealthStep } from './HealthStep';
import { memberCopy } from './memberCopy';
import { faceOf, genderOf, memberFields, openForm, relationOf, yearsTyped, type PersonForm } from './personForm';
import { likelyRelations, openParentKinds, type Beside } from './start';
import { StepDots } from './StepDots';
import { StepPager } from './StepPager';
import { useLeaveGuard } from './useLeaveGuard';

type MemberEditorProps = {
  /** The person being edited, or null to add someone new. */
  existing: Member | null;
  /** Everyone in the app now, to choose parents and partners from. */
  members: Member[];
  /** Who "you" are, as chosen in the tree. */
  selfId: string | null;
  /** Somebody new is being added beside this person, from the tree. */
  beside: Beside | null;
  /** Open on the health part. */
  startAtHealth?: boolean;
  /** Leave the editor: back to where it was opened from. */
  onClose: () => void;
};

/**
 * The add / edit form in two steps: who they are, then their health. Only the name and age are needed,
 * and "Save" is on both steps, so a person can stop after the first. It holds everything typed so far,
 * counts what was typed into a list and not added, and asks before anything filled in is left behind.
 */
export function MemberEditor({ existing, members, selfId, beside, startAtHealth = false, onClose }: MemberEditorProps) {
  const db = useDb();
  const toast = useToast();
  const lang = useLang();
  const words = memberCopy(lang);

  const [blank] = useState(() => openForm(existing ?? undefined, beside));
  const [form, setForm] = useState(blank);
  // One id for as long as the form is open, so saving again after a failure never makes a second person.
  const [id] = useState(() => existing?.id ?? randomUUID());
  const [step, setStep] = useState(startAtHealth ? 1 : 0);
  // Complaints stay hidden until the person first tries to go on, then follow every keystroke.
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // State would still read false for a second tap in the same moment; a ref does not.
  const busy = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // The form as it is this moment, ahead of the next drawing: two changes in one tap both count.
  const latest = useRef(form);
  // The age the leaf, the pickers and adult or child go by. It waits until the typing is done, so 72 is
  // never a child at "7": the field is left, or something else on the form is touched.
  const [settledAge, setSettledAge] = useState(blank.age);
  const settleAge = useCallback(() => setSettledAge(latest.current.age), []);
  const change = useCallback((patch: Partial<PersonForm>) => {
    const before = latest.current;
    latest.current = { ...before, ...patch };
    setForm(latest.current);
    if (patch.age === undefined || patch.age.mode !== before.age.mode) setSettledAge(latest.current.age);
  }, []);

  const basicsScroll = useRef<ScrollViewInstance>(null);
  const ageTop = useRef(0);

  const you = selfMember(selfId, members);
  const baseIsYou = beside !== null && you?.id === beside.base.id;

  const fields = memberFields(form);
  const kindOf = (these: Partial<Member>) => kindFor(these, existing ?? undefined, form.kind !== undefined);
  const settled = { ...form, age: settledAge };
  const age = yearsTyped(settled);
  // What the form shows. What is saved goes by the age as it was typed to the end.
  const shownKind = kindOf(memberFields(settled));
  const problems = validateBasics(fields, { lang });
  const errors = showErrors ? problems : {};

  // Who can be picked is worked out as if this person were in the family already, where they are being put:
  // a new parent of Papa cannot then be given Papa, or his daughter, as a parent.
  const { parentOptions, partnerOptions } = useMemo(() => {
    const links = { parentIds: form.parentIds, parentKinds: form.parentKinds };
    const family =
      existing === null
        ? [
            ...members.map((m) =>
              beside?.link === 'parent' && m.id === beside.base.id
                ? { ...m, parentIds: [...m.parentIds, id], parentKinds: { ...m.parentKinds, [id]: form.asParent } }
                : m,
            ),
            { ...toMember({ id, name: '?', passedAway: true }), ...links },
          ]
        : members;
    // A marriage already on record stays, whatever the parents added since make the two of them: the
    // choices are there to catch a wrong tap, not to take away what was saved.
    const offered = new Set(partnerChoices(id, family, form.parentIds).map((m) => m.id));
    for (const saved of existing?.partnerIds ?? []) if (!form.parentIds.includes(saved)) offered.add(saved);
    return {
      parentOptions: parentChoices(id, family, form.partnerIds),
      partnerOptions: family.filter((m) => offered.has(m.id)),
    };
  }, [existing, members, beside, id, form.parentIds, form.parentKinds, form.partnerIds, form.asParent]);

  const goTo = useCallback((next: number) => {
    Keyboard.dismiss();
    setStep(next);
  }, []);
  const changed = useCallback(() => JSON.stringify(latest.current) !== JSON.stringify(blank), [blank]);
  // The phone's back button steps back through the form before it closes it.
  const guard = useLeaveGuard(changed, onClose, busy, () => {
    if (step === 0) return false;
    goTo(0);
    return true;
  });

  /** True when the basics are fine. Otherwise shows what is wrong, with the first of it in view on step 1. */
  function basicsAreFine(): boolean {
    if (Object.keys(problems).length === 0) return true;
    setShowErrors(true);
    goTo(0);
    basicsScroll.current?.scrollTo({ y: problems.name === undefined ? Math.max(0, ageTop.current - tokens.space[3]) : 0, animated: false });
    return false;
  }

  function next() {
    settleAge();
    if (basicsAreFine()) goTo(1);
  }

  async function save() {
    if (busy.current) return;
    settleAge();
    if (!basicsAreFine()) return;
    busy.current = true;
    setSaving(true);
    setSaveFailed(false);
    const among = (ids: string[], options: Member[]) => ids.filter((one) => options.some((option) => option.id === one));
    const person = toMember(
      {
        ...fields,
        id,
        kind: kindOf(fields),
        relation: relationOf(form, beside, baseIsYou),
        face: faceOf(form, yearsTyped(form)),
        // A saved link that can no longer be (it would make a loop) is quietly let go.
        parentIds: among(form.parentIds, parentOptions),
        partnerIds: among(form.partnerIds, partnerOptions),
      },
      existing ?? undefined,
    );
    try {
      // A parent and their link to the child are one step: both are kept or neither is.
      if (beside?.link === 'parent') await saveParentOf(db, beside.base.id, person, form.asParent);
      else await saveMember(db, person);
    } catch {
      busy.current = false;
      setSaving(false);
      setSaveFailed(true);
      return;
    }
    toast.show(existing === null ? words.added(person.name) : words.saved, 'success');
    if (mounted.current) onClose();
  }

  const partnersOfBase = beside?.link === 'child' ? members.filter((m) => m.id !== beside.base.id && blank.parentIds.includes(m.id)) : [];
  const lead = beside === null ? words.addLead : words.beside(beside.link, [beside.base, ...partnersOfBase].map((m) => m.name));

  return (
    <FormPage
      onClose={guard.tryLeave}
      testID="member-editor-keyboard"
      bar={
        <View style={styles.progress}>
          {/* A live region, so a screen reader says the new step out loud as the form moves on. */}
          <Text accessibilityLiveRegion="polite" variant="label">
            {words.step(step + 1)}
          </Text>
          <StepDots count={2} step={step} />
        </View>
      }
      footer={
        <>
          {saveFailed ? <Problem>{words.saveFailed}</Problem> : Object.keys(errors).length > 0 ? <Problem>{formCopy(lang).fixAbove}</Problem> : null}
          <View style={styles.actions}>
            {step === 0 ? (
              <>
                <Button label={words.save} loading={saving} onPress={() => void save()} style={styles.action} variant="secondary" />
                <Button label={words.next} onPress={next} style={styles.action} />
              </>
            ) : (
              <>
                <Button label={words.back} onPress={() => goTo(0)} style={styles.action} variant="secondary" />
                <Button label={words.save} loading={saving} onPress={() => void save()} style={styles.action} />
              </>
            )}
          </View>
        </>
      }
    >
      <StepPager step={step}>
        <BasicsStep
          form={form}
          onChange={change}
          title={existing === null ? words.add : words.edit(existing.name)}
          lead={existing === null ? lead : null}
          errors={errors}
          face={faceOf(form, age)}
          gender={genderOf(form)}
          relation={relationOf(form, beside, baseIsYou)}
          kind={shownKind}
          age={age}
          onAgeSettled={settleAge}
          birthLeftOut={birthLeftOut(settledAge, form.passedAway)}
          likely={likelyRelations(beside, baseIsYou)}
          meTaken={you !== null && you.id !== id}
          parentOptions={parentOptions}
          partnerOptions={partnerOptions}
          alone={members.every((m) => m.id === id)}
          asParent={beside?.link === 'parent' ? openParentKinds(beside.base) : null}
          scrollRef={basicsScroll}
          onAgeTop={(y) => (ageTop.current = y)}
        />
        <HealthStep
          allergies={form.allergies}
          conditions={form.conditions}
          medicines={form.medicines}
          bloodGroup={form.bloodGroup}
          familyFlags={form.familyFlags}
          height={form.height}
          weight={form.weight}
          vaccines={form.vaccines}
          kind={shownKind}
          onChange={change}
        />
      </StepPager>
      <LeaveSheet visible={guard.asking} onStay={guard.stay} onLeave={guard.leave} />
    </FormPage>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  actions: { flexDirection: 'row', gap: tokens.space[2] },
  action: { flex: 1 },
});
