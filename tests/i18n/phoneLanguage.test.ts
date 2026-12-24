// The language before anyone chooses: Hindi only on a phone that is set to Hindi.

import { I18nManager } from 'react-native';

import { langOfLocale, phoneLanguage } from '../../src/i18n/phoneLanguage';
import { LANGS, LANGUAGE_NAMES, isLang, pick, say } from '../../src/i18n/say';

const phoneIs = (localeIdentifier: string | undefined) =>
  jest.spyOn(I18nManager, 'getConstants').mockReturnValue({ isRTL: false, doLeftAndRightSwapInRTL: true, localeIdentifier });

afterEach(() => {
  jest.restoreAllMocks();
});

describe('langOfLocale', () => {
  it.each(['hi', 'hi_IN', 'hi-IN', 'HI-in', 'hi_IN_#Deva'])('reads %p as Hindi', (locale) => {
    expect(langOfLocale(locale)).toBe('Hindi');
  });

  it.each(['hi-Latn-IN', 'hi_IN_#Latn'])('reads %p, Hindi in Roman letters, as Hinglish', (locale) => {
    expect(langOfLocale(locale)).toBe('Hinglish');
  });

  it.each(['en_IN', 'en', 'mr_IN', 'ta-IN', 'hil', 'ho', '', undefined])('reads %p as English', (locale) => {
    expect(langOfLocale(locale)).toBe('English');
  });
});

describe('phoneLanguage', () => {
  it('follows the phone', () => {
    phoneIs('hi_IN');
    expect(phoneLanguage()).toBe('Hindi');
    phoneIs('en_IN');
    expect(phoneLanguage()).toBe('English');
  });

  it("asks the JavaScript engine when React Native does not say", () => {
    phoneIs(undefined);
    jest.spyOn(Intl, 'DateTimeFormat').mockReturnValue({ resolvedOptions: () => ({ locale: 'hi-IN' }) } as Intl.DateTimeFormat);
    expect(phoneLanguage()).toBe('Hindi');
  });

  it('is English when neither can say', () => {
    jest.spyOn(I18nManager, 'getConstants').mockImplementation(() => {
      throw new Error('no module');
    });
    expect(phoneLanguage()).toBe('English');
  });
});

describe('say', () => {
  it('picks the words for each language, and pick is the same thing', () => {
    expect(LANGS.map((lang) => say(lang, 'en', 'hi', 'hing'))).toEqual(['en', 'hing', 'hi']);
    expect(pick).toBe(say);
  });

  it('knows the three languages, each by its own name', () => {
    expect(LANGS.every(isLang)).toBe(true);
    for (const other of ['hindi', '', null, undefined, 3]) expect(isLang(other)).toBe(false);
    expect(LANGUAGE_NAMES).toEqual({ English: 'English', Hinglish: 'Hinglish', Hindi: 'हिन्दी' });
  });
});
