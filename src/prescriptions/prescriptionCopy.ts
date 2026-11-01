// Every word on the prescription screens, in one place.

export const ADD_PRESCRIPTION = 'Add a prescription';
export const ADD_PRESCRIPTION_HINT = 'From a past doctor visit';

export const WHO_FOR = 'Who is it for?';
export const PHOTO = 'Photo of the prescription';
export const TAKE_PHOTO = 'Take a photo';
export const CHOOSE_PHOTO = 'Choose from gallery';
export const REMOVE_PHOTO = 'Remove photo';
export const DOCTOR = "Doctor's name";
export const VISIT_DATE = 'Date of the visit';
export const VISIT_DATE_HINT = 'Like 12/10/2026';
export const MEDICINES = 'Medicines written on it';
export const NOTES = 'Anything else the doctor said';
export const SAVE = 'Save prescription';
export const SAVED = 'Prescription saved';

export const CHOOSE_MEMBER = 'Choose who it is for.';
export const BAD_DATE = 'Please write the date like 12/10/2026.';
export const CAMERA_REFUSED = 'Camera is off for Sukoon. You can still choose a photo, or save without one.';
export const SAVE_FAILED = 'Could not save the prescription. Please try again.';
export const PHOTO_FAILED = 'Could not use that photo. Please try again.';
export const NO_MEMBERS = 'Add a family member first, then you can add their prescription.';

export const PRESCRIPTIONS = 'Prescriptions';
/** The thumbnail's name, with the visit's date (as it is shown) so each one reads differently. */
export const openPhotoLabel = (date: string) => `Open the photo of the prescription from ${date}`;
export const PHOTO_VIEWER = 'Photo of the prescription, full size';
export const CLOSE_PHOTO = 'Close';
