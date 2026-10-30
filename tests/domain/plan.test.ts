import {
  FREE_HISTORY_LIMIT,
  FREE_MEMBER_LIMIT,
  canAddMember,
  historyLimit,
  isPlusSetting,
  placesLeft,
} from '../../src/domain/plan';

describe('free plan member limit', () => {
  it('is five members in total, any mix of adults and children', () => {
    expect(FREE_MEMBER_LIMIT).toBe(5);
  });

  it('lets a free family add members until it has five', () => {
    expect(canAddMember(0, false)).toBe(true);
    expect(canAddMember(4, false)).toBe(true);
    expect(canAddMember(5, false)).toBe(false);
    expect(canAddMember(6, false)).toBe(false);
  });

  it('lets Plus add members without a limit', () => {
    expect(canAddMember(5, true)).toBe(true);
    expect(canAddMember(50, true)).toBe(true);
  });

  it('counts the places left on the free plan', () => {
    expect(placesLeft(0, false)).toBe(5);
    expect(placesLeft(4, false)).toBe(1);
    expect(placesLeft(5, false)).toBe(0);
  });

  it('never reports negative places, even if a family is over the limit', () => {
    expect(placesLeft(7, false)).toBe(0);
  });

  it('reports no limit (null) on Plus', () => {
    expect(placesLeft(9, true)).toBeNull();
    expect(placesLeft(0, true)).toBeNull();
  });
});

describe('free plan history limit', () => {
  it('shows the ten newest check-ins', () => {
    expect(FREE_HISTORY_LIMIT).toBe(10);
    expect(historyLimit(false)).toBe(10);
  });

  it('shows everything (no limit, null) on Plus', () => {
    expect(historyLimit(true)).toBeNull();
  });
});

describe('reading the saved plan', () => {
  it('treats "1" and "true" as Plus', () => {
    expect(isPlusSetting('1')).toBe(true);
    expect(isPlusSetting('true')).toBe(true);
  });

  it('treats anything else, including nothing saved, as the free plan', () => {
    expect(isPlusSetting(null)).toBe(false);
    expect(isPlusSetting('0')).toBe(false);
    expect(isPlusSetting('false')).toBe(false);
    expect(isPlusSetting('')).toBe(false);
  });
});
