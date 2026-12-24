import { StyleSheet, View } from 'react-native';

import { tokens } from '../theme/tokens';
import { Screen } from '../ui/Screen';
import { AboutSection } from './AboutSection';
import { AccountSection } from './AccountSection';
import { AiChatSection } from './AiChatSection';
import { AppearanceSection } from './AppearanceSection';
import { BackupSection } from './BackupSection';
import { DemoSection } from './DemoSection';
import { EasyReadingSection } from './EasyReadingSection';
import { LanguageSection } from './LanguageSection';
import { SETTINGS_TITLE } from './settingsCopy';
import { SignOutSection } from './SignOutSection';
import { VoiceSection } from './VoiceSection';
import { WeatherSection } from './WeatherSection';

/**
 * Settings: Log out first, then how the app looks, how big the text is, and whether chats check the
 * local weather, whether chats may use the smart (AI) chat, then the app's language, backups, the
 * sample family, what Sukoon is, and the account (privacy policy, delete). The look, the text size and
 * the language are held for the whole app, so they need no reading here.
 */
export function SettingsScreen() {
  return (
    <Screen scroll title={SETTINGS_TITLE} edges={['top', 'left', 'right']}>
      <View style={styles.page}>
        <SignOutSection />
        <AppearanceSection />
        <EasyReadingSection />
        <VoiceSection />
        <WeatherSection />
        <AiChatSection />
        <LanguageSection />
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
});
