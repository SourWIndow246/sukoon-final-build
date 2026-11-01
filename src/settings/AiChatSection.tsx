import { useDb } from '../db/DbProvider';
import { setSetting } from '../db/settings';
import { readAiChoice } from '../chat/engineChoice';
import { useToast } from '../ui/Toast';
import { useFocusLoad } from '../ui/useFocusLoad';
import { Section } from './Section';
import { SAVE_FAILED, SMART_CHAT, SMART_CHAT_HINT } from './settingsCopy';
import { SwitchRow } from './SwitchRow';

/**
 * Whether chats may use the smart (AI) chat. The choice is saved, then read back so the switch shows
 * what is really stored; a choice never made shows as off. The first chat asks the same question.
 */
export function AiChatSection() {
  const db = useDb();
  const toast = useToast();
  const { data, reload } = useFocusLoad(async () => (await readAiChoice(db)) === 'on', [db]);
  const on = data ?? false;

  async function toggle() {
    try {
      await setSetting(db, 'aiChat', on ? 'off' : 'on');
    } catch {
      toast.show(SAVE_FAILED);
      return;
    }
    reload();
  }

  return (
    <Section title={SMART_CHAT}>
      <SwitchRow
        label={SMART_CHAT}
        hint={SMART_CHAT_HINT}
        value={on}
        onToggle={() => void toggle()}
        testID="ai-chat-switch"
      />
    </Section>
  );
}
