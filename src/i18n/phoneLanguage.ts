// What the app speaks before anyone has chosen: Hindi on a phone set to Hindi, else English.

import { I18nManager } from 'react-native';

import type { Lang } from '../domain/types';

/** "hi", "hi_IN" or "hi-IN" is Hindi. "hi-Latn" is Hindi in Roman letters, which Sukoon calls Hinglish. */
export function langOfLocale(locale: string | undefined): Lang {
  const [language, ...rest] = (locale ?? '').toLowerCase().split(/[-_]/);
  if (language !== 'hi') return 'English';
  return rest.some((part) => part.replace('#', '') === 'latn') ? 'Hinglish' : 'Hindi';
}

/** The phone's own language, from React Native, or from the JavaScript engine when that is silent. */
export function phoneLanguage(): Lang {
  try {
    const { localeIdentifier } = I18nManager.getConstants();
    return langOfLocale(localeIdentifier ?? Intl.DateTimeFormat().resolvedOptions().locale);
  } catch {
    return 'English';
  }
}
