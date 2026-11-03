import { useDb } from '../db/DbProvider';
import { getSetting, setSetting } from '../db/settings';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { useFocusLoad } from '../ui/useFocusLoad';
import { READ_QUESTIONS, READ_QUESTIONS_HINT, VOICE, VOICE_TYPING_NOTE } from '../voice/voiceCopy';
import { Section } from './Section';
import { SAVE_FAILED } from './settingsCopy';
import { SwitchRow } from './SwitchRow';

/** Reading questions aloud by themselves, and where spoken answers go. */
export function VoiceSection() {
  const db = useDb();
  const toast = useToast();
  const { data, reload } = useFocusLoad(async () => (await getSetting(db, 'readAloud')) === 'on', [db]);
  const on = data ?? false;

  async function toggle() {
    try {
      await setSetting(db, 'readAloud', on ? 'off' : 'on');
    } catch {
      toast.show(SAVE_FAILED);
      return;
    }
    reload();
  }

  return (
    <Section title={VOICE}>
      <SwitchRow
        label={READ_QUESTIONS}
        hint={READ_QUESTIONS_HINT}
        value={on}
        onToggle={() => void toggle()}
        testID="read-aloud-switch"
      />
      <Text variant="caption">{VOICE_TYPING_NOTE}</Text>
    </Section>
  );
}
