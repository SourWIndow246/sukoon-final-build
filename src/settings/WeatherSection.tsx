import { useRef } from 'react';

import { useDb } from '../db/DbProvider';
import { getSetting, setSetting } from '../db/settings';
import { useToast } from '../ui/Toast';
import { useFocusLoad } from '../ui/useFocusLoad';
import { askForLocation } from '../weather/location';
import { Section } from './Section';
import { LOCATION_REFUSED, SAVE_FAILED, WEATHER, WEATHER_HINT } from './settingsCopy';
import { SwitchRow } from './SwitchRow';

/**
 * Whether a new chat may check the local weather. Turning it on asks the phone for location first;
 * if that is refused it stays off. The choice is saved, then read back so the switch shows what is
 * really stored.
 */
export function WeatherSection() {
  const db = useDb();
  const toast = useToast();
  const { data, reload } = useFocusLoad(async () => (await getSetting(db, 'weather')) === 'on', [db]);
  const on = data ?? false;
  // A second press while the phone's location question is still open must not ask again.
  const busy = useRef(false);

  async function toggle() {
    if (busy.current) return;
    busy.current = true;
    try {
      const next = !on;
      if (next && !(await askForLocation())) {
        toast.show(LOCATION_REFUSED);
        return;
      }
      try {
        await setSetting(db, 'weather', next ? 'on' : 'off');
      } catch {
        toast.show(SAVE_FAILED);
        return;
      }
      reload();
    } finally {
      busy.current = false;
    }
  }

  return (
    <Section title={WEATHER}>
      <SwitchRow
        label={WEATHER}
        hint={WEATHER_HINT}
        value={on}
        onToggle={() => void toggle()}
        testID="weather-switch"
      />
    </Section>
  );
}
