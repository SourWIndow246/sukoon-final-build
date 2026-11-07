// The words of "What did the doctor say?".

import type { DoctorVerdict } from '../db/checkins';

export const ASK_DOCTOR = 'What did the doctor say?';
export const DOCTOR_SHEET_TITLE = 'What did the doctor say?';
export const DOCTOR_SHEET_HINT = 'This helps you and the next doctor see the whole story. It stays on this phone.';
export const DOCTOR_NOTE = 'Anything the doctor said, in your words';
export const DOCTOR_SAVE = 'Save';
export const DOCTOR_CANCEL = 'Cancel';
export const DOCTOR_SAVE_FAILED = "Couldn't save that. Please try again.";
export const DOCTOR_PDF_HEADING = 'What the doctor said';

export const VERDICTS: DoctorVerdict[] = ['agreed', 'more', 'less', 'none'];

export function verdictLabel(verdict: DoctorVerdict): string {
  switch (verdict) {
    case 'agreed':
      return 'Agreed with Sukoon';
    case 'more':
      return 'More serious than Sukoon said';
    case 'less':
      return 'Less serious than Sukoon said';
    case 'none':
      return "Didn't see a doctor";
  }
}

/** The button once there is an answer: "Doctor said: Agreed with Sukoon · Change". */
export const doctorSaid = (verdict: DoctorVerdict) => `Doctor said: ${verdictLabel(verdict)} · Change`;

/** The short line on a History row: "Doctor: agreed with Sukoon". */
export function historyDoctorLine(verdict: DoctorVerdict): string {
  const label = verdictLabel(verdict);
  return `Doctor: ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
}
