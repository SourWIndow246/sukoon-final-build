// The words the result screen itself says, not the engine's: card titles, the red actions, what to
// take along, and the plain messages for when the result cannot be shown. They are English for now;
// the engine's own words arrive in whichever language the chat was in, and are never changed here.

import type { Light } from '../domain/types';

export const WHY = 'Why';
export const WATCH_FOR = 'Watch for';
export const HOW_TO_WATCH = 'How to watch';
export const WHO_TO_SEE = 'Who to see';
export const TAKE_ALONG = 'What to take along';

/** At home the engine's steps are home care; for yellow and red they are simply what to do. */
export function doTitle(light: Light): string {
  return light === 'green' ? 'What to do at home' : 'What to do';
}

/** What to bring when going to hospital. The screen's own short list. */
export const TAKE_ALONG_ITEMS: readonly string[] = [
  'Your medicine list',
  'Any reports you have',
  'Someone to go with you',
];

export const CALL_112 = 'Call 112';
export const NEAREST_EMERGENCY = 'Nearest emergency department';

/** Shown when the phone would not open the dialler or Maps, so the person knows to do it by hand. */
export const CALL_FAILED = 'Please dial 112 on your phone.';
export const NEAREST_FAILED = 'Please open Maps and search for the nearest hospital.';

export const EXPORT_FOR_DOCTOR = 'Export for your doctor';

export function resultFor(name: string): string {
  return `Result for ${name}`;
}

export const MISSING = "We couldn't find this check-in.";
export const UNFINISHED = "This check-in isn't finished yet.";
export const CONTINUE_CHAT = 'Continue the chat';
export const LOAD_FAILED = 'Sorry, this result could not open.';
