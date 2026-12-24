// The app's language in one place. Copy itself lives beside its screen in `*Copy.ts`, as functions
// of `lang` built with `say`.

export { LANGS, LANGUAGE_NAMES, isLang, pick, say } from './say';
export { allergyLabel, conditionLabel, genderLabel, kindLabel, relationLabel } from './labels';
export { LanguageProvider, useLang, useLangChosen, useRestoreLang, useSetLang } from './LanguageProvider';
export { LanguageSync } from './LanguageSync';
