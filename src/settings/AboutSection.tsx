import { DISCLAIMER } from '../auth/consent';
import { Text } from '../ui/Text';
import { Section } from './Section';
import { ABOUT } from './settingsCopy';

/** What Sukoon is and is not, word for word as it was agreed to when the app first opened. */
export function AboutSection() {
  return (
    <Section title={ABOUT}>
      <Text testID="settings-disclaimer">{DISCLAIMER}</Text>
    </Section>
  );
}
