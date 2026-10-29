import { useDb } from '../db/DbProvider';
import { setSetting } from '../db/settings';
import type { Lang } from '../domain/types';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { ChoiceRow, type Choice } from './ChoiceRow';
import { Section } from './Section';
import { CHAT_LANGUAGE, CHAT_LANGUAGE_HINT, SAVE_FAILED } from './settingsCopy';

const CHOICES: readonly Choice<Lang>[] = [
  { value: 'English', label: 'English' },
  { value: 'Hinglish', label: 'Hinglish' },
  { value: 'Hindi', label: 'Hindi' },
];

type LanguageSectionProps = {
  /** The language saved now (or what new chats start in when none was). */
  language: Lang;
  /** Called once a new choice is saved, so the screen reads it back. */
  onSaved: () => void;
};

/** Which language new care chats start in. What a person types in a chat still sets its language. */
export function LanguageSection({ language, onSaved }: LanguageSectionProps) {
  const db = useDb();
  const toast = useToast();

  async function choose(next: Lang) {
    try {
      await setSetting(db, 'language', next);
    } catch {
      toast.show(SAVE_FAILED);
      return;
    }
    onSaved();
  }

  return (
    <Section title={CHAT_LANGUAGE}>
      <Text>{CHAT_LANGUAGE_HINT}</Text>
      <ChoiceRow choices={CHOICES} value={language} onChoose={(next) => void choose(next)} />
    </Section>
  );
}
