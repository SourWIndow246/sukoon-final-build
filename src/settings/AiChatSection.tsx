import { useDb } from '../db/DbProvider';
import { getSetting, setSetting, type SettingKey } from '../db/settings';
import { readAiChoice } from '../chat/engineChoice';
import { RX_SETTING, RX_SETTING_HINT } from '../prescriptions/rxCopy';
import { useToast } from '../ui/Toast';
import { useFocusLoad } from '../ui/useFocusLoad';
import { Section } from './Section';
import { SAVE_FAILED, SMART_CHAT, SMART_CHAT_HINT } from './settingsCopy';
import { SwitchRow } from './SwitchRow';

/**
 * Whether chats may use the smart (AI) chat. The choice is saved, then read back so the switch shows
 * what is really stored; a choice never made shows as off. The first chat asks the same question.
 * Reading prescription photos is a choice of its own, asked the first time it is used.
 */
export function AiChatSection() {
  const db = useDb();
  const toast = useToast();
  const { data, reload } = useFocusLoad(
    async () => ({ chat: (await readAiChoice(db)) === 'on', rx: (await getSetting(db, 'rxReading')) === 'on' }),
    [db],
  );
  const on = data?.chat ?? false;
  const rx = data?.rx ?? false;

  async function toggle(key: SettingKey, now: boolean) {
    try {
      await setSetting(db, key, now ? 'off' : 'on');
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
        onToggle={() => void toggle('aiChat', on)}
        testID="ai-chat-switch"
      />
      <SwitchRow
        label={RX_SETTING}
        hint={RX_SETTING_HINT}
        value={rx}
        onToggle={() => void toggle('rxReading', rx)}
        testID="rx-reading-switch"
      />
    </Section>
  );
}
