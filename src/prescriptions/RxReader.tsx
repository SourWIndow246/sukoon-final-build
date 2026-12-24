import { useEffect, useRef, useState } from 'react';

import type { RxReading } from '../../supabase/functions/_shared/readPrescription';
import { isAiLimitError } from '../ai/aiLimit';
import { aiReachable, localDay, restAiToday } from '../chat/engineChoice';
import { useDb } from '../db/DbProvider';
import { getSetting, setSetting } from '../db/settings';
import { useLang } from '../i18n';
import { Button } from '../ui/Button';
import { PrescriptionReadIcon } from '../ui/icons';
import { Text } from '../ui/Text';
import { RxConsentSheet } from './RxConsentSheet';
import { readPrescription } from './rxClient';
import { rxCopy } from './rxCopy';

type RxReaderProps = {
  /** The photo attached to the form. */
  photoPath: string;
  /** What was read, for the form to fill in its empty fields. */
  onRead: (reading: RxReading) => void;
  /** A reading has started or ended, for the line over the photo. */
  onReading: (reading: boolean) => void;
};

/**
 * "Read this prescription" under the photo. It shows only when reading could work (the AI can be
 * reached, it is not resting after the daily limit, and it is not turned off in Settings), asks until
 * the person has said Allow once, and sends nothing before that. Nothing is saved here: the form is
 * filled in and the person checks it before Save.
 */
export function RxReader({ photoPath, onRead, onReading }: RxReaderProps) {
  const words = rxCopy(useLang());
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
    onReading(true);
    setNote(words.reading);
    const photo = photoPath;
    try {
      const result = await readPrescription(photo);
      if (!mounted.current || currentPhoto.current !== photo) return;
      onRead(result);
      setNote(words.check);
    } catch (error) {
      if (!mounted.current || currentPhoto.current !== photo) return;
      if (isAiLimitError(error)) {
        await restAiToday(db).catch(() => undefined);
        setNote(words.resting);
        setOffered(false);
      } else {
        setNote(words.failed);
      }
    } finally {
      busy.current = false;
      if (mounted.current) {
        setReading(false);
        onReading(false);
      }
    }
  }

  async function press() {
    const choice = await getSetting(db, 'rxReading').catch(() => null);
    if (choice === 'on') return read();
    setAsking(true);
  }

  async function allow() {
    setAsking(false);
    await setSetting(db, 'rxReading', 'on').catch(() => undefined);
    await read();
  }

  return (
    <>
      {offered ? (
        <Button icon={PrescriptionReadIcon} label={words.read} loading={reading} onPress={() => void press()} variant="secondary" />
      ) : null}
      {note !== null ? <Text accessibilityLiveRegion="polite">{note}</Text> : null}
      <RxConsentSheet
        visible={asking}
        onAllow={() => void allow()}
        onDismiss={() => setAsking(false)}
      />
    </>
  );
}
