// The colour chips above the list, and the colour each one filters on.

import { lightLabel } from '../domain/lightWords';
import type { Light } from '../domain/types';
import { ALL_COLOURS } from './historyCopy';

export type ColourFilter = {
  label: string;
  /** The colour to list, or undefined for every check-in. */
  light: Light | undefined;
};

/** All, then green, yellow, red, in the words the rest of the app uses for them. */
export const COLOUR_FILTERS: readonly ColourFilter[] = [
  { label: ALL_COLOURS, light: undefined },
  { label: lightLabel('green', 'English'), light: 'green' },
  { label: lightLabel('yellow', 'English'), light: 'yellow' },
  { label: lightLabel('red', 'English'), light: 'red' },
];
