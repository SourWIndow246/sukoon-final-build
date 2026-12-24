import { useState } from 'react';

import { useDb } from '../db/DbProvider';
import { hasSampleFamily, loadSampleFamily, removeSampleFamily } from '../demo/sampleFamily';
import { useLang } from '../i18n';
import { tryAgain } from '../result/resultCopy';
import { LeafAvatar } from '../ui/art';
import { Button } from '../ui/Button';
import { RetryIcon } from '../ui/icons';
import { Text } from '../ui/Text';
import { useToast } from '../ui/Toast';
import { useFocusLoad } from '../ui/useFocusLoad';
import { Notice } from './Notice';
import { MARK_SIZE, Section } from './Section';
import {
  couldNotRead,
  loadSample,
  removeSample,
  sampleFailed,
  sampleHint,
  sampleLoaded,
  sampleRemoved,
  sampleTitle,
} from './settingsCopy';

/** Kamla's face, from the sample family itself. */
const SAMPLE_FACE = 7;

/**
 * Add or remove the fictional sample family, for demos. It is made in the language the app speaks.
 * `revision` changes when the family was replaced from outside, as a restored backup does.
 */
export function DemoSection({ revision }: { revision: number }) {
  const db = useDb();
  const toast = useToast();
  const lang = useLang();
  const { data: loaded, error, reload } = useFocusLoad(() => hasSampleFamily(db), [db, revision]);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    try {
      if (loaded) {
        await removeSampleFamily(db);
        toast.show(sampleRemoved(lang), 'success');
      } else {
        await loadSampleFamily(db, lang);
        toast.show(sampleLoaded(lang), 'success');
      }
    } catch {
      toast.show(sampleFailed(lang), 'error');
    } finally {
      setBusy(false);
      reload();
    }
  }

  return (
    <Section title={sampleTitle(lang)} mark={<LeafAvatar face={SAMPLE_FACE} size={MARK_SIZE} />}>
      <Text>{sampleHint(lang)}</Text>
      {error ? (
        <Notice text={couldNotRead(lang)} action={{ label: tryAgain(lang), icon: RetryIcon, onPress: reload }} />
      ) : (
        <Button
          label={loaded ? removeSample(lang) : loadSample(lang)}
          variant="secondary"
          loading={busy}
          // Until it is known whether the family is there, the button could say the wrong thing.
          disabled={loaded === null}
          onPress={() => void toggle()}
        />
      )}
    </Section>
  );
}
