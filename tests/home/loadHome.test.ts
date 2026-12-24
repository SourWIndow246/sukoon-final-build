import { onBranch, placesOnBranch } from '../../src/home/loadHome';
import { member } from '../db/fixtures';

const family = (...names: string[]) => names.map((name) => member({ id: name.toLowerCase(), name }));
const idsOf = (people: { id: string }[]) => people.map(({ id }) => id);

describe('who sits on the branch', () => {
  const five = family('Raghu', 'Vinod', 'Kamla', 'Rajesh', 'Isha');

  it('is everyone, with a leaf to add someone while there is room', () => {
    expect(onBranch(five.slice(0, 2), [], 4)).toEqual({ members: five.slice(0, 2), last: 'add' });
  });

  it('is everyone and nothing else when they fit exactly', () => {
    expect(onBranch(five, [], 5)).toEqual({ members: five, last: null });
  });

  it('keeps the last place for the way to everyone when they do not fit', () => {
    const { members, last } = onBranch(five, [], 4);

    expect(idsOf(members)).toEqual(['raghu', 'vinod', 'kamla']);
    expect(last).toBe('everyone');
  });

  it("has the people of the latest check-ins on it, still in the family's own order", () => {
    expect(idsOf(onBranch(five, ['isha', 'kamla'], 4).members)).toEqual(['raghu', 'kamla', 'isha']);
  });

  it('is not confused by somebody who is no longer there, or who had two check-ins', () => {
    expect(idsOf(onBranch(five, ['gone', 'isha', 'isha'], 3).members)).toEqual(['raghu', 'isha']);
  });
});

describe('how many fit', () => {
  it('is five short names on a usual phone and four on a narrow one', () => {
    expect(placesOnBranch(328, family('Raghu', 'Vinod'))).toBe(5);
    expect(placesOnBranch(288, family('Raghu', 'Vinod'))).toBe(4);
  });

  it('is fewer when a name has a long word, so it is not broken in two', () => {
    expect(placesOnBranch(328, family('Raghu', 'Chandrakant'))).toBe(3);
  });

  // How wide each name really is, in the app's own Mukta SemiBold at 17 px, and 4 dp of space beside it.
  it.each([
    ['Mummy', 60.7],
    ['Lakshmi', 60.6],
    ['Sushma', 58],
    ['Mohammed', 88.3],
    ['Savitri', 47.8],
  ])('gives %s room on one line, at every text size that still has the branch', (name, wide) => {
    for (const room of [288, 328, 379]) {
      for (const fontScale of [1, 1.15, 1.25]) {
        const places = placesOnBranch(room, family('Raghu', name), fontScale);
        expect(room / places).toBeGreaterThanOrEqual(wide * fontScale + 4);
      }
    }
  });

  it('counts how wide the letters are and not only how many, so a slim name costs nobody their place', () => {
    expect(placesOnBranch(328, family('Raghu', 'Savitri'))).toBe(5);
    expect(placesOnBranch(328, family('Raghu', 'Mummy'))).toBe(4);
  });

  it('does not count the vowel signs of Hindi as letters', () => {
    expect(placesOnBranch(328, family('सुनीता', 'मुन्नी'))).toBe(5);
  });

  it('is never fewer than two, nor so many that a tablet has tiny ones', () => {
    expect(placesOnBranch(80, family('Chandrakant'))).toBe(2);
    expect(placesOnBranch(1200, family('Raghu'))).toBe(8);
  });
});
