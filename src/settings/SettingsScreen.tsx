import { useCallback, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { useLang } from '../i18n';
import { tokens } from '../theme/tokens';
import { Foliage } from '../ui/art';
import { Screen } from '../ui/Screen';
import { AboutSection } from './AboutSection';
import { AccountSection } from './AccountSection';
import { AppearanceSection } from './AppearanceSection';
import { BackupSection } from './BackupSection';
import { CareChatSection } from './CareChatSection';
import { DemoSection } from './DemoSection';
import { LanguageSection } from './LanguageSection';
import { settingsTitle } from './settingsCopy';

/** How far down the leaves behind the title reach, in dp. */
const LEAVES = tokens.touch * 3;

/**
 * Settings, in the order people look for things: the language and the look first, then what a care chat
 * may use, the backup, the sample family, what Sukoon is, and the account last. The language, the look and
 * the text size are held for the whole app, so they need no reading here; the other parts read their own
 * choices, and again when a backup has replaced them.
 */
export function SettingsScreen() {
  const lang = useLang();
  const { width } = useWindowDimensions();
  const [revision, setRevision] = useState(0);
  const restored = useCallback(() => setRevision((n) => n + 1), []);

  return (
    <Screen
      scroll
      title={settingsTitle(lang)}
      edges={['top', 'left', 'right']}
      backdrop={<Foliage variant="crown" width={width} height={LEAVES} />}
    >
      <View style={styles.page}>
        <LanguageSection />
        <AppearanceSection />
        <CareChatSection revision={revision} />
        <BackupSection onRestored={restored} />
        <DemoSection revision={revision} />
        <AboutSection />
        <AccountSection />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // The branch of the tab bar lies over the foot of the page.
  page: { gap: tokens.space[5], paddingTop: tokens.space[2], paddingBottom: tokens.space[3] },
});
