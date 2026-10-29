// The sentences of the family-history banner, made from the conditions on a person's ancestor
// lines. Wording is fixed: "Family history: watch for early signs of diabetes (Dadi)".

import { familyHistoryNotes } from '../../src/member/dashboard/familyHistory';

describe('familyHistoryNotes', () => {
  it('names the condition in lower case, with the relative it comes from', () => {
    expect(familyHistoryNotes([{ condition: 'diabetes', relative: 'Dadi' }])).toEqual([
      'Family history: watch for early signs of diabetes (Dadi)',
    ]);
  });

  it('lists every relative a condition comes from, in the order they were found', () => {
    expect(
      familyHistoryNotes([
        { condition: 'diabetes', relative: 'Dadi' },
        { condition: 'diabetes', relative: 'Papa' },
      ]),
    ).toEqual(['Family history: watch for early signs of diabetes (Dadi, Papa)']);
  });

  it('gives each condition its own sentence, in the order they first appear', () => {
    expect(
      familyHistoryNotes([
        { condition: 'diabetes', relative: 'Dadi' },
        { condition: 'thyroid', relative: 'Nani' },
        { condition: 'diabetes', relative: 'Papa' },
      ]),
    ).toEqual([
      'Family history: watch for early signs of diabetes (Dadi, Papa)',
      'Family history: watch for early signs of thyroid (Nani)',
    ]);
  });

  it('treats the same condition written in different capitals as one', () => {
    expect(
      familyHistoryNotes([
        { condition: 'Heart disease', relative: 'Dada' },
        { condition: 'heart disease', relative: 'Papa' },
      ]),
    ).toEqual(['Family history: watch for early signs of heart disease (Dada, Papa)']);
  });

  it('does not repeat a name that comes up twice for one condition', () => {
    expect(
      familyHistoryNotes([
        { condition: 'diabetes', relative: 'Papa' },
        { condition: 'diabetes', relative: 'Papa' },
      ]),
    ).toEqual(['Family history: watch for early signs of diabetes (Papa)']);
  });

  it('is empty when no ancestor has anything', () => {
    expect(familyHistoryNotes([])).toEqual([]);
  });
});
