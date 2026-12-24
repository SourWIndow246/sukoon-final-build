import { useDb } from '../db/DbProvider';
import { getSetting, setSetting } from '../db/settings';
import { useLang } from '../i18n';
import { tryAgain } from '../result/resultCopy';
import { useTheme } from '../theme/ThemeProvider';
import { lookNotSaved } from '../theme/themeCopy';
import { RetryIcon, TextSizeIcon } from '../ui/icons';
import { useToast } from '../ui/Toast';
import { useFocusLoad } from '../ui/useFocusLoad';
import { Notice } from './Notice';
import { couldNotRead, easyReading as title, easyReadingHint } from './settingsCopy';
import { SwitchRow } from './SwitchRow';

/**
 * Bigger, bolder text and taller buttons. The choice is saved, then the whole app changes at once. The
 * theme starts on "off" and keeps that when the saved choice cannot be read (ThemeSync), so it is read
 * here too: the switch shows neither side until it is known, and a read that works puts the size right.
 */
export function EasyReadingRow() {
  const db = useDb();
  const lang = useLang();
  const toast = useToast();
  const { easyReading, setEasyReading, restoreEasyReading } = useTheme();
  const { data, error, reload } = useFocusLoad(async () => {
    restoreEasyReading((await getSetting(db, 'easyReading')) === 'on');
    return { read: true };
  }, [db]);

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
    <>
      <SwitchRow
        label={title(lang)}
        hint={easyReadingHint(lang)}
        icon={TextSizeIcon}
        value={data === null || error ? null : easyReading}
        onToggle={() => void toggle()}
        testID="easy-reading-switch"
      />
      {error ? <Notice text={couldNotRead(lang)} action={{ label: tryAgain(lang), icon: RetryIcon, onPress: reload }} /> : null}
    </>
  );
}
