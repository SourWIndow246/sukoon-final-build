import { useDb } from '../db/DbProvider';
import { setSetting } from '../db/settings';
import { useTheme } from '../theme/ThemeProvider';
import { useToast } from '../ui/Toast';
import { Section } from './Section';
import { EASY_READING, EASY_READING_HINT, SAVE_FAILED } from './settingsCopy';
import { SwitchRow } from './SwitchRow';

/** Bigger, bolder text and taller buttons. The choice is saved, then the whole app changes at once. */
export function EasyReadingSection() {
  const db = useDb();
  const toast = useToast();
  const { easyReading, setEasyReading } = useTheme();

  async function toggle() {
    const next = !easyReading;
    try {
      await setSetting(db, 'easyReading', next ? 'on' : 'off');
    } catch {
      toast.show(SAVE_FAILED);
      return;
    }
    setEasyReading(next);
  }

  return (
    <Section title={EASY_READING}>
      <SwitchRow
        label={EASY_READING}
        hint={EASY_READING_HINT}
        value={easyReading}
        onToggle={() => void toggle()}
        testID="easy-reading-switch"
      />
    </Section>
  );
}
