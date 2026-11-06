import { StyleSheet, View } from 'react-native';

import { readStartLanguage } from '../chat/careSession';
import type { Db } from '../db/Db';
import { useDb } from '../db/DbProvider';
import type { Lang } from '../domain/types';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { useFocusLoad } from '../ui/useFocusLoad';
import { AboutSection } from './AboutSection';
import { AccountSection } from './AccountSection';
import { AiChatSection } from './AiChatSection';
import { AppearanceSection } from './AppearanceSection';
import { BackupSection } from './BackupSection';
import { DemoSection } from './DemoSection';
import { EasyReadingSection } from './EasyReadingSection';
import { LanguageSection } from './LanguageSection';
import { LOAD_FAILED, SETTINGS_TITLE } from './settingsCopy';
import { SignOutSection } from './SignOutSection';
import { VoiceSection } from './VoiceSection';
import { WeatherSection } from './WeatherSection';

type SavedSettings = { language: Lang };

async function loadSettings(db: Db): Promise<SavedSettings> {
  return { language: await readStartLanguage(db) };
}

/**
 * Settings: Log out first, then how the app looks, how big the text is, and whether chats check the
 * local weather, whether chats may use the smart (AI) chat, then which language new chats start in,
 * backups, the sample family, what Sukoon is, and the account (privacy policy, delete). The language is read again each time the tab comes
 * back into view. The look and text size are the theme's own, so they need no reading.
 */
export function SettingsScreen() {
  const db = useDb();
  const { data, error, reload } = useFocusLoad(() => loadSettings(db), [db]);

  return (
    <Screen scroll title={SETTINGS_TITLE} edges={['top', 'left', 'right']}>
      <View style={styles.page}>
        <SignOutSection />
        <AppearanceSection />
        <EasyReadingSection />
        <VoiceSection />
        <WeatherSection />
        <AiChatSection />
        {data === null ? (
          error ? (
            <View style={styles.problem}>
              <Text>{LOAD_FAILED}</Text>
              <Button label="Try again" variant="secondary" onPress={reload} />
            </View>
          ) : null
        ) : (
          <LanguageSection language={data.language} onSaved={reload} />
        )}
        <BackupSection />
        <DemoSection />
        <AboutSection />
        <AccountSection />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: tokens.space[4] },
  problem: { gap: tokens.space[3] },
});
