// The Google sign-in bridge, with the Kotlin module and the crypto calls replaced by stand-ins.

import { requireOptionalNativeModule } from 'expo';
import { digestStringAsync, randomUUID } from 'expo-crypto';
import { Platform } from 'react-native';

import {
  clearGoogleCredentialState,
  isGoogleSignInAvailable,
  nativeGoogleSignIn,
  NO_GOOGLE_ACCOUNT,
  requestGoogleCredential,
  type NativeGoogleSignIn,
} from '../../src/auth/googleSignIn';

jest.mock('expo', () => ({ requireOptionalNativeModule: jest.fn() }));
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: jest.fn(),
  randomUUID: jest.fn(),
}));

const requireModule = jest.mocked(requireOptionalNativeModule);
const digest = jest.mocked(digestStringAsync);
const uuid = jest.mocked(randomUUID);

const ORIGINAL_ENV = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const ORIGINAL_OS = Platform.OS;

function setOs(os: typeof Platform.OS) {
  Object.defineProperty(Platform, 'OS', { configurable: true, get: () => os });
}

function fakeNative(): jest.Mocked<NativeGoogleSignIn> {
  return { signIn: jest.fn(), clearCredentialState: jest.fn() };
}

let native: jest.Mocked<NativeGoogleSignIn>;

beforeEach(() => {
  native = fakeNative();
  requireModule.mockReturnValue(native);
  uuid.mockReturnValue('11111111-2222-3333-4444-555555555555');
  digest.mockResolvedValue('hashed-nonce-hex');
  setOs('android');
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web-client.apps.googleusercontent.com';
});

afterEach(() => {
  if (ORIGINAL_ENV === undefined) delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  else process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = ORIGINAL_ENV;
  setOs(ORIGINAL_OS);
  jest.clearAllMocks();
});

describe('whether Google sign-in is offered', () => {
  it('is not offered without the client id', () => {
    delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    expect(isGoogleSignInAvailable()).toBe(false);
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = '   ';
    expect(isGoogleSignInAvailable()).toBe(false);
  });

  it('is not offered without the native module', () => {
    requireModule.mockReturnValue(null);
    expect(isGoogleSignInAvailable()).toBe(false);
  });

  it('is not offered off Android', () => {
    setOs('ios');
    expect(nativeGoogleSignIn()).toBeNull();
    expect(isGoogleSignInAvailable()).toBe(false);
  });

  it('is offered with both the client id and the native module', () => {
    expect(isGoogleSignInAvailable()).toBe(true);
    expect(requireModule).toHaveBeenCalledWith('SukoonGoogleSignIn');
  });
});

describe('asking for a Google credential', () => {
  it('passes the client id and the SHA-256 of the nonce, and returns the token with the raw nonce', async () => {
    native.signIn.mockResolvedValue('id-token');

    const result = await requestGoogleCredential();

    expect(digest).toHaveBeenCalledWith('SHA-256', '11111111-2222-3333-4444-555555555555');
    expect(native.signIn).toHaveBeenCalledWith('web-client.apps.googleusercontent.com', 'hashed-nonce-hex');
    expect(result).toEqual({ token: 'id-token', nonce: '11111111-2222-3333-4444-555555555555' });
  });

  it('returns null when the person closes the picker', async () => {
    native.signIn.mockResolvedValue(null);
    await expect(requestGoogleCredential()).resolves.toBeNull();
  });

  it('passes errors through with their code', async () => {
    native.signIn.mockRejectedValue(Object.assign(new Error('No Google account on this phone.'), { code: NO_GOOGLE_ACCOUNT }));

    await expect(requestGoogleCredential()).rejects.toMatchObject({ code: 'ERR_NO_GOOGLE_ACCOUNT' });
  });

  it('throws when Google sign-in is not available', async () => {
    requireModule.mockReturnValue(null);
    await expect(requestGoogleCredential()).rejects.toThrow('not available');

    requireModule.mockReturnValue(native);
    delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    await expect(requestGoogleCredential()).rejects.toThrow('not available');
    expect(native.signIn).not.toHaveBeenCalled();
  });
});

describe('forgetting the chosen account', () => {
  it('asks the native module to clear it', async () => {
    native.clearCredentialState.mockResolvedValue(undefined);
    await clearGoogleCredentialState();
    expect(native.clearCredentialState).toHaveBeenCalledTimes(1);
  });

  it('never throws, whether the native call fails or the module is missing', async () => {
    native.clearCredentialState.mockRejectedValue(new Error('boom'));
    await expect(clearGoogleCredentialState()).resolves.toBeUndefined();

    requireModule.mockReturnValue(null);
    await expect(clearGoogleCredentialState()).resolves.toBeUndefined();
  });
});
