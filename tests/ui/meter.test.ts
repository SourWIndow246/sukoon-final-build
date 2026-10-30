// Where the meter's needle points. The dial is a half circle read from its left end (0 degrees)
// to its right end (180), split into three equal zones; the needle rests in the middle of one.

import { needleAngle } from '../../src/ui/Meter';

describe('needleAngle', () => {
  it('points at the middle of the green zone for home care', () => {
    expect(needleAngle('green')).toBe(30);
  });

  it('points straight up, at the middle of the yellow zone, for observe', () => {
    expect(needleAngle('yellow')).toBe(90);
  });

  it('points at the middle of the red zone for hospital', () => {
    expect(needleAngle('red')).toBe(150);
  });

  it('keeps the three lights in order from left to right, inside the half circle', () => {
    const angles = (['green', 'yellow', 'red'] as const).map(needleAngle);
    expect([...angles].sort((a, b) => a - b)).toEqual(angles);
    for (const angle of angles) {
      expect(angle).toBeGreaterThan(0);
      expect(angle).toBeLessThan(180);
    }
  });
});
