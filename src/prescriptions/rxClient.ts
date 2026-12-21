// Sends one prescription photo to the read-prescription function and returns what it read. The
// photo is made smaller on the phone first; the saved photo is not changed. Every failure is an
// Error carrying no photo or text, and the daily limit is an AiLimitError, as for the smart chat.

import type { RxReading } from '../../supabase/functions/_shared/readPrescription';
import { AiLimitError, isAiLimitError, isDailyLimit } from '../ai/aiLimit';
import { getSupabase, readCachedUserId } from '../auth/supabase';
import { smallerJpeg } from './jpeg';

const FAILED = 'The prescription could not be read.';
// Big enough to read handwriting, small enough to send on a weak connection.
const LONG_SIDE = 1600;
const QUALITY = 0.7;
const TIMEOUT_MS = 30_000;

async function call(photoUri: string): Promise<RxReading> {
  const client = getSupabase();
  if (!client || (await readCachedUserId()) === null) throw new Error(FAILED);
  const data = await smallerJpeg(photoUri, LONG_SIDE, QUALITY);
  const { data: reply, error } = await client.functions.invoke('read-prescription', {
    body: { mimeType: 'image/jpeg', data },
  });
  if (error && (await isDailyLimit(error))) throw new AiLimitError();
  const reading = (reply as { reading?: RxReading } | null)?.reading;
  if (error || !reading || !Array.isArray(reading.medicines)) throw new Error(FAILED);
  return reading;
}

/** What was read from the photo. Throws AiLimitError at the daily limit and an Error otherwise. */
export async function readPrescription(photoUri: string): Promise<RxReading> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      call(photoUri),
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error(FAILED)), TIMEOUT_MS);
      }),
    ]);
  } catch (error) {
    if (isAiLimitError(error)) throw error;
    throw new Error(FAILED);
  } finally {
    clearTimeout(timer);
  }
}
