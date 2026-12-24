// The colour chips above the list, and the colour each one filters on.

import { lightLabel } from '../domain/lightWords';
import type { Lang, Light } from '../domain/types';
import { allLights } from './historyCopy';

export type ColourFilter = {
  label: string;
  /** The colour to list, or undefined for every check-in. */
  light: Light | undefined;
};

/** All, then green, yellow, red, in the words the rest of the app uses for them. */
export function colourFilters(lang: Lang): ColourFilter[] {
  return [
    { label: allLights(lang), light: undefined },
    ...(['green', 'yellow', 'red'] as const).map((light) => ({ label: lightLabel(light, lang), light })),
  ];
}
