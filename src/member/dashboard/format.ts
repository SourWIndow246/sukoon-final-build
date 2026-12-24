// How a name is set at the top of a page. Names are never cut: a person is told apart by the whole of one.

/** The longest word that fits beside the face in the biggest letters, and in the next size down. */
const FITS_BIG = 9;
const FITS_BESIDE = 12;

const longestWord = (name: string) => Math.max(0, ...name.split(/\s+/).map((word) => [...word].length));

/** The size a name is written in, so that no word of it is broken across lines. */
export const nameSize = (name: string): 'display' | 'title' => (longestWord(name) > FITS_BIG ? 'title' : 'display');

/** Whether a name can stand beside the face; one with a very long word goes under it. */
export const fitsBesideFace = (name: string): boolean => longestWord(name) <= FITS_BESIDE;
