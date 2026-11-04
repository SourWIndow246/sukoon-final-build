import { Text } from '../ui/Text';
import { VOICE, VOICE_TYPING_NOTE } from '../voice/voiceCopy';
import { Section } from './Section';

/** Where spoken answers go. Reading aloud is the speaker switch at the top of the chat. */
export function VoiceSection() {
  return (
    <Section title={VOICE}>
      <Text variant="caption">{VOICE_TYPING_NOTE}</Text>
    </Section>
  );
}
