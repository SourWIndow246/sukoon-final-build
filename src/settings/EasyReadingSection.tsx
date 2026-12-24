import { useDb } from '../db/DbProvider';
import { setSetting } from '../db/settings';
import { useLang } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { lookNotSaved } from '../theme/themeCopy';
import { TextSizeIcon } from '../ui/icons';
import { useToast } from '../ui/Toast';
import { easyReading as title, easyReadingHint } from './settingsCopy';
import { SwitchRow } from './SwitchRow';

/** Bigger, bolder text and taller buttons. The choice is saved, then the whole app changes at once. */
export function EasyReadingRow() {
  const db = useDb();
  const lang = useLang();
  const toast = useToast();
  const { easyReading, setEasyReading } = useTheme();

  async function toggle() {
    const next = !easyReading;
    try {
      await setSetting(db, 'easyReading', next ? 'on' : 'off');
    } catch {
      toast.show(lookNotSaved(lang), 'error');
      return;
    }
    setEasyReading(next);
  }

  return (
    <SwitchRow
      label={title(lang)}
      hint={easyReadingHint(lang)}
      icon={TextSizeIcon}
      value={easyReading}
      onToggle={() => void toggle()}
      testID="easy-reading-switch"
    />
  );
}
