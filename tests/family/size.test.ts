import { banyanLayout } from '../../src/family/banyan';
import { linesFor, nameOnly, nodeSize, plateLine, wordWidth } from '../../src/family/size';
import { tokens } from '../../src/theme/tokens';
import { member } from '../db/fixtures';
import { apart, overlaps } from './banyan/checks';
import { family } from './banyan/families';

const plain = { t: tokens.type, fontScale: 1, easyReading: false };
const short = [member({ id: 'a', name: 'Papa', relation: 'Papa' }), member({ id: 'b', name: 'Mummy', relation: 'Mummy' })];

test('lines are counted between words, and Hindi vowel signs take no room', () => {
  expect(linesFor('Papa', 10)).toBe(1);
  expect(linesFor('Lakshmi Venkataraman', 13)).toBe(2);
  expect(linesFor('Venkataramanan', 7)).toBe(2);
  expect(linesFor('सावित्री', 5)).toBe(1);
});

test('short names keep the tree close together; a long one gives everybody a second line', () => {
  const small = nodeSize(short, null, 'English', plain);
  const long = nodeSize([...short, member({ id: 'c', name: 'Lakshmi Venkataraman Iyer', relation: 'Nani' })], null, 'English', plain);
  expect(small.nameLines).toBe(1);
  expect(long.nameLines).toBe(2);
  expect(long.cellHeight - small.cellHeight).toBe(tokens.type.bodyStrong.lineHeight);
});

test('one long word makes every place wide enough for it, up to a point', () => {
  const small = nodeSize(short, null, 'English', plain);
  const size = (name: string) => nodeSize([...short, member({ id: 'c', name, relation: 'Nani' })], null, 'English', plain);
  const { fontSize } = tokens.type.bodyStrong;
  const long = size('Lakshmi Venkataraman');
  expect(long.cellWidth).toBeGreaterThan(small.cellWidth);
  expect(wordWidth('Lakshmi Venkataraman', fontSize)).toBeLessThanOrEqual(long.cellWidth);
  expect(size('Savitri Devi').cellWidth).toBe(small.cellWidth);
  expect(size('W'.repeat(40)).cellWidth).toBeLessThanOrEqual(small.cellWidth * 1.25);
});

test('a name on its own gets bigger, but never wider than its plate', () => {
  const size = nodeSize([...short, member({ id: 'c', name: 'Lakshmi Venkataraman', relation: 'Nani' })], null, 'English', plain);
  const { fontSize } = tokens.type.bodyStrong;
  expect(nameOnly('Papa', size, fontSize)).toBe(1.25);
  const long = nameOnly('Lakshmi Venkataraman', size, fontSize);
  expect(long).toBeGreaterThanOrEqual(1);
  expect(wordWidth('Lakshmi Venkataraman', fontSize) * long).toBeLessThanOrEqual(size.cellWidth);
});

test('places grow with the text, and stop growing', () => {
  const at = (fontScale: number, easyReading = false) => nodeSize(short, null, 'English', { ...plain, fontScale, easyReading });
  expect(at(1.3).cellWidth).toBeGreaterThan(at(1).cellWidth);
  expect(at(2).cellWidth).toBe(at(1.7).cellWidth);
  // The words are held to the same limit, or they would run out of their place.
  expect(at(2).fontLimit).toBeCloseTo(1.7);
  expect(at(2, true).fontLimit * tokens.type.scale.extraLarge).toBeCloseTo(1.7);
});

test('someone who has died is said to be in our memory, and you are "You"', () => {
  expect(plateLine(member({ id: 'x', relation: 'Dadi', passedAway: true }), false, 'English')).toBe('Dadi, In our memory');
  expect(plateLine(member({ id: 'x', relation: 'Self' }), true, 'Hindi')).toBe('आप');
});

test('the engine keeps everybody apart at these sizes too', () => {
  for (const lang of ['English', 'Hindi'] as const) {
    for (const fontScale of [1, 1.7]) {
      const size = nodeSize(short, null, lang, { ...plain, fontScale });
      for (const [n, seed] of [[12, 1], [40, 2], [120, 3]]) {
        const layout = banyanLayout(family(n, seed, { shuffle: true }), size);
        expect(overlaps(layout)).toEqual([]);
        expect(apart(layout)).toEqual([]);
      }
    }
  }
});
