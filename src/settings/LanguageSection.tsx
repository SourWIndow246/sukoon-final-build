import type { Lang } from '../domain/types';
import { LANGS, LANGUAGE_NAMES, useLang, useSetLang } from '../i18n';
import { lookNotSaved } from '../theme/themeCopy';
import { LanguageIcon } from '../ui/icons';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { ChoiceRow, type Choice } from './ChoiceRow';
import { Section } from './Section';
import { languageHint, languageTitle } from './settingsCopy';

const CHOICES: readonly Choice<Lang>[] = LANGS.map((value) => ({ value, label: LANGUAGE_NAMES[value] }));

/**
 * The language of the whole app, new care chats included. It changes at once. When the account could
 * not save it, a toast says so; the choice stays on this phone and is saved the next time it can be.
 * What a person types in a chat still sets that chat's language. First on the page, each choice in its
 * own words: someone who cannot read the rest must still find it.
 */
export function LanguageSection() {
  const lang = useLang();
  const setLang = useSetLang();
  const toast = useToast();

  async function choose(next: Lang) {
    if (!(await setLang(next))) toast.show(lookNotSaved(next), 'error');
  }

  return (
    <Section title={languageTitle(lang)} icon={LanguageIcon}>
      <ChoiceRow choices={CHOICES} value={lang} onChoose={(next) => void choose(next)} />
      <Text variant="caption">{languageHint(lang)}</Text>
    </Section>
  );
}
