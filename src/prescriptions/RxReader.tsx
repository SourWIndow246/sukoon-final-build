import { useEffect, useRef, useState } from 'react';
import { ScanText } from 'lucide-react-native';

import type { RxReading } from '../../supabase/functions/_shared/readPrescription';
import { AI_RESTING } from '../ai/aiCopy';
import { isAiLimitError } from '../ai/aiLimit';
import { aiReachable, localDay, restAiToday } from '../chat/engineChoice';
import { useDb } from '../db/DbProvider';
import { getSetting, setSetting } from '../db/settings';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';
import { RxConsentSheet } from './RxConsentSheet';
import { readPrescription } from './rxClient';
import { RX_CHECK, RX_FAILED, RX_READ, RX_READING } from './rxCopy';

type RxReaderProps = {
  /** The photo attached to the form. */
  photoPath: string;
  /** What was read, for the form to fill in its empty fields. */
  onRead: (reading: RxReading) => void;
};

/**
 * "Read this prescription" under the photo. It shows only when reading could work (the AI can be
 * reached, it is not resting after the daily limit, and the person has not said no), asks the
 * one-time question first, and sends nothing before Allow. Nothing is saved here: the form is
 * filled in and the person checks it before Save.
 */
export function RxReader({ photoPath, onRead }: RxReaderProps) {
  const db = useDb();
  const [offered, setOffered] = useState(false);
  const [asking, setAsking] = useState(false);
  const [reading, setReading] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const mounted = useRef(true);
  const busy = useRef(false);
  // The photo on the form now: a reading of an earlier one is dropped when it comes back.
  const currentPhoto = useRef(photoPath);
  currentPhoto.current = photoPath;

  useEffect(() => {
    mounted.current = true;
    setNote(null);
    void (async () => {
      const offer =
        (await aiReachable()) &&
        (await getSetting(db, 'aiRestDay')) !== localDay(new Date()) &&
        (await getSetting(db, 'rxReading')) !== 'off';
      if (mounted.current) setOffered(offer);
    })().catch(() => undefined);
    return () => {
      mounted.current = false;
    };
  }, [db, photoPath]);

  async function read() {
    if (busy.current) return;
    busy.current = true;
    setReading(true);
    setNote(RX_READING);
    const photo = photoPath;
    try {
      const result = await readPrescription(photo);
      if (!mounted.current || currentPhoto.current !== photo) return;
      onRead(result);
      setNote(RX_CHECK);
    } catch (error) {
      if (!mounted.current || currentPhoto.current !== photo) return;
      if (isAiLimitError(error)) {
        await restAiToday(db).catch(() => undefined);
        setNote(AI_RESTING);
        setOffered(false);
      } else {
        setNote(RX_FAILED);
      }
    } finally {
      busy.current = false;
      if (mounted.current) setReading(false);
    }
  }

  async function press() {
    const choice = await getSetting(db, 'rxReading').catch(() => null);
    if (choice === 'on') return read();
    setAsking(true);
  }

  async function answer(choice: 'on' | 'off') {
    setAsking(false);
    await setSetting(db, 'rxReading', choice).catch(() => undefined);
    if (choice === 'on') await read();
    else setOffered(false);
  }

  return (
    <>
      {offered ? (
        <Button icon={ScanText} label={RX_READ} loading={reading} onPress={() => void press()} variant="secondary" />
      ) : null}
      {note !== null ? <Text accessibilityLiveRegion="polite">{note}</Text> : null}
      <RxConsentSheet
        visible={asking}
        onAllow={() => void answer('on')}
        onDecline={() => void answer('off')}
        onDismiss={() => setAsking(false)}
      />
    </>
  );
}
