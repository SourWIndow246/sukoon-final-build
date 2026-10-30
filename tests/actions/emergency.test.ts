// The two emergency actions open the phone's own dialler and Maps. Linking is mocked, so these
// check exactly which address is opened and what happens when the phone cannot open it.

import { Linking } from 'react-native';

import { callEmergency, nearestEmergency } from '../../src/actions/emergency';

// React Native's Jest set-up already makes Linking.openURL a mock, which spyOn reuses, so what one
// test told it to do and how often it was called is cleared by hand before the next.
afterEach(() => {
  jest.mocked(Linking.openURL).mockReset();
});

describe('callEmergency', () => {
  it('opens the dialler on 112, and says it worked', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);

    await expect(callEmergency()).resolves.toBe(true);

    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith('tel:112');
  });

  it('says it did not work, rather than throwing, when the phone cannot open the dialler', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No app can open tel:112'));

    await expect(callEmergency()).resolves.toBe(false);
  });

  it('says it did not work when opening fails at once, before it returns a promise', async () => {
    jest.spyOn(Linking, 'openURL').mockImplementation(() => {
      throw new Error('Linking is not available');
    });

    await expect(callEmergency()).resolves.toBe(false);
  });
});

describe('nearestEmergency', () => {
  it('searches Maps for an emergency hospital near the person, and says it worked', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);

    await expect(nearestEmergency()).resolves.toBe(true);

    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith('geo:0,0?q=emergency+hospital+near+me');
  });

  it('says it did not work, rather than throwing, when there is no Maps app', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('No app can open geo:'));

    await expect(nearestEmergency()).resolves.toBe(false);
  });

  it('says it did not work when opening fails at once, before it returns a promise', async () => {
    jest.spyOn(Linking, 'openURL').mockImplementation(() => {
      throw new Error('Linking is not available');
    });

    await expect(nearestEmergency()).resolves.toBe(false);
  });
});
