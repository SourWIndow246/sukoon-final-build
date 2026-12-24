import { Linking } from 'react-native';

import { useLang } from '../i18n';
import { PRIVACY_POLICY_URL } from '../legal/links';
import { Button } from '../ui/Button';
import { InfoIcon, LockIcon } from '../ui/icons';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { Section } from './Section';
import { aboutTitle, disclaimer, opensBrowser, privacyFailed, privacyPolicy } from './settingsCopy';

/** What Sukoon is and is not, word for word as it was agreed to when the app first opened, and the privacy policy. */
export function AboutSection() {
  const lang = useLang();
  const toast = useToast();

  return (
    <Section title={aboutTitle(lang)} icon={InfoIcon}>
      <Text testID="settings-disclaimer">{disclaimer(lang)}</Text>
      <Button
        label={privacyPolicy(lang)}
        icon={LockIcon}
        variant="ghost"
        hint={opensBrowser(lang)}
        onPress={() => void Linking.openURL(PRIVACY_POLICY_URL).catch(() => toast.show(privacyFailed(lang), 'error'))}
      />
    </Section>
  );
}
