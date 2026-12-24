// Touch feedback: each helper asks Android for one kind of touch, falls back to one every phone
// knows, and never throws or leaves a promise unhandled, because it is only ever an extra.

import { performAndroidHapticsAsync } from 'expo-haptics';

import { failure, snap, success, tick, warning } from '../../src/ui/haptics';

const perform = jest.mocked(performAndroidHapticsAsync);
const settled = () => new Promise((resolve) => setImmediate(resolve));

beforeEach(() => {
  perform.mockReset();
  perform.mockResolvedValue(undefined);
});

describe('haptics', () => {
  it.each([
    ['tick', tick, 'segment-tick'],
    ['snap', snap, 'gesture-end'],
    ['success', success, 'confirm'],
    ['failure', failure, 'reject'],
    ['warning', warning, 'long-press'],
  ])('%s is one touch', async (_name, fire, kind) => {
    expect(fire()).toBeUndefined();
    await settled();
    expect(perform.mock.calls).toEqual([[kind]]);
  });

  it('uses an older kind of touch where the phone does not have the new one', async () => {
    perform.mockRejectedValueOnce(new Error('not on this Android'));
    tick();
    await settled();
    expect(perform.mock.calls).toEqual([['segment-tick'], ['clock-tick']]);
  });

  it('stays quiet when the phone can do neither', async () => {
    perform.mockRejectedValue(new Error('no haptics'));
    expect(() => failure()).not.toThrow();
    await settled();
    expect(perform).toHaveBeenCalledTimes(2);
  });

  it('survives a module that throws at once', async () => {
    perform.mockImplementation(() => {
      throw new Error('module missing');
    });
    expect(() => success()).not.toThrow();
    await settled();
  });
});
