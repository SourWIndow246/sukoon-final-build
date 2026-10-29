/** @jest-environment node */
// Consent is kept in SecureStore, not in the database: the database belongs to a signed-in
// account and does not exist yet when the disclaimer is shown.

import { DISCLAIMER, hasConsented, recordConsent } from '../../src/auth/consent';

const mockStore = new Map<string, string>();
let mockUnreadable = false;

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (name: string) => {
    if (mockUnreadable) throw new Error('Keystore unavailable');
    return mockStore.get(name) ?? null;
  }),
  setItemAsync: jest.fn(async (name: string, value: string) => {
    mockStore.set(name, value);
  }),
}));

beforeEach(() => {
  mockStore.clear();
  mockUnreadable = false;
});

describe('DISCLAIMER', () => {
  it('is the exact wording the product requires', () => {
    expect(DISCLAIMER).toBe(
      'Sukoon is not a medical device and does not give diagnoses. Always consult a qualified doctor. In an emergency call 112.',
    );
  });
});

describe('consent', () => {
  it('has not been given on a fresh install', async () => {
    expect(await hasConsented()).toBe(false);
  });

  it('is remembered once given, as an ISO time under the key consentAt', async () => {
    await recordConsent(new Date('2026-10-29T12:30:00.000Z'));

    expect(mockStore.get('consentAt')).toBe('2026-10-29T12:30:00.000Z');
    expect(await hasConsented()).toBe(true);
  });

  it('stamps the current time when no time is given', async () => {
    await recordConsent();
    expect(Date.now() - Date.parse(mockStore.get('consentAt') as string)).toBeLessThan(5_000);
  });

  it('does not count a damaged value as consent', async () => {
    mockStore.set('consentAt', 'not a time');
    expect(await hasConsented()).toBe(false);
  });

  it('shows the disclaimer again, rather than failing, when the store cannot be read', async () => {
    await recordConsent();
    mockUnreadable = true;

    expect(await hasConsented()).toBe(false);
  });
});
