import { useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { readAiChoice } from '../chat/engineChoice';
import { useDb } from '../db/DbProvider';
import { getSetting, setSetting, type SettingKey } from '../db/settings';
import { useLang } from '../i18n';
import { rxSetting, rxSettingHint } from '../prescriptions/rxCopy';
import { tryAgain } from '../result/resultCopy';
import { lookNotSaved } from '../theme/themeCopy';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { AiIcon, ChatIcon, MicIcon, PrescriptionReadIcon, RetryIcon, WeatherIcon } from '../ui/icons';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { useFocusLoad } from '../ui/useFocusLoad';
import { openPhoneSettings, voiceTypingNote } from '../voice/voiceCopy';
import { askForLocation } from '../weather/location';
import { Notice } from './Notice';
import { Section } from './Section';
import {
  chatsTitle,
  couldNotRead,
  locationRefused,
  smartChat,
  smartChatHint,
  weather,
  weatherHint,
} from './settingsCopy';
import { SwitchRow } from './SwitchRow';

/**
 * What a care chat may use, and what leaves the phone when it does: the AI, reading a prescription photo,
 * the weather, and where spoken words go. Each choice is saved, then read back, so a switch shows only
 * what is really stored: nothing until it is known, and the reason in its place when it cannot be read. A
 * choice never made is off.
 *
 * `revision` changes when the choices were replaced from outside, as a restored backup does.
 */
export function CareChatSection({ revision }: { revision: number }) {
  const db = useDb();
  const lang = useLang();
  const toast = useToast();
  const { c, icon, largeText } = useTheme();
  const { data, error, reload } = useFocusLoad(
    async () => ({
      aiChat: (await readAiChoice(db)) === 'on',
      rxReading: (await getSetting(db, 'rxReading')) === 'on',
      weather: (await getSetting(db, 'weather')) === 'on',
    }),
    [db, revision],
  );
  const [refused, setRefused] = useState(false);
  // A second press while a choice is being saved, or while the phone is asking, must not start another.
  const busy = useRef(false);

  async function toggle(key: SettingKey & keyof NonNullable<typeof data>) {
    if (data === null || busy.current) return;
    const next = !data[key];
    busy.current = true;
    try {
      if (key === 'weather') {
        const allowed = !next || (await askForLocation());
        setRefused(!allowed);
        if (!allowed) return;
      }
      await setSetting(db, key, next ? 'on' : 'off');
      reload();
    } catch {
      toast.show(lookNotSaved(lang), 'error');
    } finally {
      busy.current = false;
    }
  }

  if (error) {
    return (
      <Section title={chatsTitle(lang)} icon={ChatIcon} panel>
        <Notice text={couldNotRead(lang)} action={{ label: tryAgain(lang), icon: RetryIcon, onPress: reload }} />
      </Section>
    );
  }

  return (
    <Section title={chatsTitle(lang)} icon={ChatIcon} panel>
      <SwitchRow
        label={smartChat(lang)}
        hint={smartChatHint(lang)}
        icon={AiIcon}
        value={data?.aiChat ?? null}
        onToggle={() => void toggle('aiChat')}
        testID="ai-chat-switch"
      />
      <SwitchRow
        label={rxSetting(lang)}
        hint={rxSettingHint(lang)}
        icon={PrescriptionReadIcon}
        value={data?.rxReading ?? null}
        onToggle={() => void toggle('rxReading')}
        testID="rx-reading-switch"
      />
      <SwitchRow
        label={weather(lang)}
        hint={weatherHint(lang)}
        icon={WeatherIcon}
        value={data?.weather ?? null}
        onToggle={() => void toggle('weather')}
        testID="weather-switch"
      />
      {refused ? (
        <Notice
          text={locationRefused(lang)}
          action={{ label: openPhoneSettings(lang), onPress: () => void Linking.openSettings().catch(() => undefined) }}
        />
      ) : null}
      <View style={[styles.note, { borderTopColor: c.line }]}>
        {largeText ? null : <MicIcon color={c.accent} size={icon.medium} />}
        <Text variant="caption" style={styles.words}>
          {voiceTypingNote(lang)}
        </Text>
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  note: {
    flexDirection: 'row',
    gap: tokens.space[2],
    paddingTop: tokens.space[3],
    borderTopWidth: tokens.border.hair,
  },
  words: { flex: 1 },
});
