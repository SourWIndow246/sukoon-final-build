import { useTheme, type ThemeMode } from '../theme/ThemeProvider';
import { useSaveAppearance } from '../theme/useSaveAppearance';
import { ChoiceRow, type Choice } from './ChoiceRow';
import { Section } from './Section';
import { APPEARANCE } from './settingsCopy';

const CHOICES: readonly Choice<ThemeMode>[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'Phone setting' },
];

/** Dark, Light or whatever the phone is set to. The choice is saved, then the whole app changes at once. */
export function AppearanceSection() {
  const { preference } = useTheme();
  const save = useSaveAppearance();

  return (
    <Section title={APPEARANCE}>
      <ChoiceRow choices={CHOICES} value={preference} onChoose={(mode) => void save(mode)} />
    </Section>
  );
}
