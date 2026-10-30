// Small pieces of wording the dashboard sections share.

/** "62 years", and "1 year" for a one-year-old. */
export function ageText(age: number): string {
  return age === 1 ? '1 year' : `${age} years`;
}
