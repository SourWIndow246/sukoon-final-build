import type { Lang } from '../domain/types';
import { say } from '../i18n';

export const lookNotSaved = (lang: Lang) =>
  say(
    lang,
    'Your choice was not saved. Please try again.',
    'आपकी पसंद सेव नहीं हुई। फिर से कोशिश करें।',
    'Aapki pasand save nahi hui. Phir se koshish karein.',
  );
