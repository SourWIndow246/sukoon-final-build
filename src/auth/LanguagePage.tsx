import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { Lang } from '../domain/types';
import { LANGS, LANGUAGE_NAMES, useSetLang } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { Foliage } from '../ui/art';
import { tick } from '../ui/haptics';
import { ForwardIcon } from '../ui/icons';
import { PressableScale } from '../ui/PressableScale';
import { Rise } from '../ui/Rise';
import { Screen } from '../ui/Screen';
import { Text } from '../ui/Text';
import { CHOOSE_LANGUAGE, thisLanguage } from './authCopy';
import { LanternHead } from './LanternHead';

const LEAVES = tokens.touch * 4;

type LanguagePageProps = {
  onChosen: () => void;
  /** Let the lantern light, the first time the app is ever opened. */
  play?: boolean;
};

/**
 * Which language should Sukoon speak? Each choice is written in its own words, so it can be found by
 * someone who cannot read the other two. One tap chooses, changes the whole app and moves on.
 */
export function LanguagePage({ onChosen, play }: LanguagePageProps) {
  const { c, icon } = useTheme();
  const { width } = useWindowDimensions();
  const setLang = useSetLang();

  function choose(lang: Lang) {
    tick();
    // It shows at once. If the phone cannot keep it, it still holds until the app is closed.
    void setLang(lang);
    onChosen();
  }

  return (
    <Screen scroll testID="language-page" backdrop={<Foliage variant="crown" width={width} height={LEAVES} />}>
      <View style={styles.page}>
        <LanternHead play={play} />
        <View accessible accessibilityRole="header" accessibilityLabel={CHOOSE_LANGUAGE.join('. ')} style={styles.question}>
          {CHOOSE_LANGUAGE.map((line) => (
            <Text key={line} variant="title" style={styles.centred}>
              {line}
            </Text>
          ))}
        </View>
        <View style={styles.choices}>
          {LANGS.map((lang, index) => (
            <Rise key={lang} index={index}>
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={`${LANGUAGE_NAMES[lang]}. ${thisLanguage(lang)}`}
                onPress={() => choose(lang)}
                style={[styles.choice, { backgroundColor: c.surface, borderColor: c.outline }]}
              >
                <View style={styles.words}>
                  <Text variant="title">{LANGUAGE_NAMES[lang]}</Text>
                  <Text muted>{thisLanguage(lang)}</Text>
                </View>
                <ForwardIcon color={c.accent} size={icon.medium} />
              </PressableScale>
            </Rise>
          ))}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'space-evenly', gap: tokens.space[4] },
  question: { gap: tokens.space[0] },
  centred: { textAlign: 'center' },
  choices: { gap: tokens.space[2] },
  choice: {
    minHeight: tokens.touch + tokens.space[4],
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    paddingVertical: tokens.space[2],
    paddingHorizontal: tokens.space[4],
    borderWidth: tokens.border.strong,
    ...leafCorner('button'),
  },
  words: { flex: 1 },
});
