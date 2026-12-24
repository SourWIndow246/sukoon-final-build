// The sign in each lamp, so no light is ever told by its colour alone: a house for care at home, an
// eye for keeping watch, a hospital. They are drawn solid, on the icons' 32 grid, because inside a
// small lamp thin lines would close up.

import type { Light } from '../../domain/types';
import { disc } from './shapes';

export type Sign = {
  /** Filled; a shape inside another is a hole. */
  d: string;
};

export const SIGNS: Record<Light, Sign> = {
  green: {
    d: `M16 4.2a2.4 2.4 0 0 1 1.6.6l11 9.7a1.9 1.9 0 0 1-1.3 3.3H25.6v8.2a2 2 0 0 1-2 2H8.4a2 2 0 0 1-2-2v-8.2H4.7a1.9 1.9 0 0 1-1.3-3.3l11-9.7A2.4 2.4 0 0 1 16 4.2Z${disc(16, 18.6, 3.8)}`,
  },
  yellow: {
    d: `M16 5.8C22 5.8 26.7 9 30 14.7a2.6 2.6 0 0 1 0 2.6C26.7 23 22 26.2 16 26.2S5.3 23 2 17.3a2.6 2.6 0 0 1 0-2.6C5.3 9 10 5.8 16 5.8ZM16 9.2C11.7 9.2 8.2 11.5 5.5 16C8.2 20.5 11.7 22.8 16 22.8S23.8 20.5 26.5 16C23.8 11.5 20.3 9.2 16 9.2Z${disc(16, 16, 4.4)}`,
  },
  red: {
    d: 'M8 3.5h16a2 2 0 0 1 2 2V25.3h1.7a1.6 1.6 0 0 1 0 3.2H4.3a1.6 1.6 0 0 1 0-3.2H6V5.5a2 2 0 0 1 2-2ZM14 8v3.8h-3.8v4H14v3.8h4v-3.8h3.8v-4H18V8Z',
  },
};
