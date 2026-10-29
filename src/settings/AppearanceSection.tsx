import { useDb } from '../db/DbProvider';
import { setSetting } from '../db/settings';
import { useTheme, type ThemeMode } from '../theme/ThemeProvider';
import { useToast } from '../ui/Toast';
import { ChoiceRow, type Choice } from './ChoiceRow';
import { Section } from './Section';
import { APPEARANCE, SAVE_FAILED } from './settingsCopy';

const CHOICES: readonly Choice<ThemeMode>[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'Phone setting' },
];

/** Dark, Light or whatever the phone is set to. The choice is saved, then the whole app changes at once. */
export function AppearanceSection() {
  const db = useDb();
  const toast = useToast();
  const { preference, setMode } = useTheme();

  async function choose(mode: ThemeMode) {
    try {
      await setSetting(db, 'appearance', mode);
    } catch {
      toast.show(SAVE_FAILED);
      return;
    }
    setMode(mode);
  }

  return (
    <Section title={APPEARANCE}>
      <ChoiceRow choices={CHOICES} value={preference} onChoose={(mode) => void choose(mode)} />
    </Section>
  );
}
