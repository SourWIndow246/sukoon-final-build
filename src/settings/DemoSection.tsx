import { useState } from 'react';
import { Users } from 'lucide-react-native';

import { useDb } from '../db/DbProvider';
import { hasSampleFamily, loadSampleFamily, removeSampleFamily } from '../demo/sampleFamily';
import { useLang } from '../i18n';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { useFocusLoad } from '../ui/useFocusLoad';
import { Section } from './Section';

export const DEMO = 'Demo';
export const DEMO_HINT = 'Eleven made-up people with a few past check-ins, for showing Sukoon to others. Your real family is never touched.';
export const LOAD_SAMPLE = 'Load sample family';
export const REMOVE_SAMPLE = 'Remove sample family';
export const SAMPLE_LOADED = 'Sample family added.';
export const SAMPLE_REMOVED = 'Sample family removed.';
export const SAMPLE_FAILED = "Couldn't change the sample family. Please try again.";

/** Load or remove the fictional sample family, for demos. It is made in the language the app speaks. */
export function DemoSection() {
  const db = useDb();
  const toast = useToast();
  const lang = useLang();
  const { data, reload } = useFocusLoad(() => hasSampleFamily(db), [db]);
  const [busy, setBusy] = useState(false);
  const loaded = data ?? false;

  async function toggle() {
    setBusy(true);
    try {
      if (loaded) {
        await removeSampleFamily(db);
        toast.show(SAMPLE_REMOVED);
      } else {
        await loadSampleFamily(db, lang);
        toast.show(SAMPLE_LOADED);
      }
    } catch {
      toast.show(SAMPLE_FAILED);
    } finally {
      setBusy(false);
      reload();
    }
  }

  return (
    <Section title={DEMO}>
      <Text muted>{DEMO_HINT}</Text>
      <Button
        label={loaded ? REMOVE_SAMPLE : LOAD_SAMPLE}
        icon={Users}
        variant="secondary"
        loading={busy}
        onPress={() => void toggle()}
      />
    </Section>
  );
}
