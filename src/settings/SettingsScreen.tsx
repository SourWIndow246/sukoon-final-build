import { StyleSheet, View } from 'react-native';

import { readStartLanguage } from '../chat/careSession';
import type { Db } from '../db/Db';
import { useDb } from '../db/DbProvider';
import { getSetting } from '../db/settings';
import { isPlusSetting } from '../domain/plan';
import type { Lang } from '../domain/types';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { useFocusLoad } from '../ui/useFocusLoad';
import { AboutSection } from './AboutSection';
import { AiChatSection } from './AiChatSection';
import { AppearanceSection } from './AppearanceSection';
import { BackupSection } from './BackupSection';
import { DemoSection } from './DemoSection';
import { EasyReadingSection } from './EasyReadingSection';
import { LanguageSection } from './LanguageSection';
import { PlanSection } from './PlanSection';
import { LOAD_FAILED, SETTINGS_TITLE } from './settingsCopy';
import { SignOutSection } from './SignOutSection';
import { VoiceSection } from './VoiceSection';
import { WeatherSection } from './WeatherSection';

type SavedSettings = { language: Lang; plus: boolean };

async function loadSettings(db: Db): Promise<SavedSettings> {
  const language = await readStartLanguage(db);
  const plus = isPlusSetting(await getSetting(db, 'plus'));
  return { language, plus };
}

/**
 * Settings: Log out first, then how the app looks, how big the text is, and whether chats check the
 * local weather, whether chats may use the smart (AI) chat, then which language new chats start in, the demo plan, and what Sukoon is. The
 * language and plan are read again each time the tab comes back into view, so Plus switched on in
 * the paywall shows on return. The look and text size are the theme's own, so they need no reading.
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
          <>
            <LanguageSection language={data.language} onSaved={reload} />
            <PlanSection plus={data.plus} onChanged={reload} />
          </>
        )}
        <BackupSection />
        <DemoSection />
        <AboutSection />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: tokens.space[4] },
  problem: { gap: tokens.space[3] },
});
