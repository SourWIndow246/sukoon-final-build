// The first screen: which language, then the disclaimer in it. The exact English words are always there,
// one big button agrees, and that records consent and hands control back to the start-up gate.

import { act, render, screen, userEvent, within } from '@testing-library/react-native';
import { BackHandler, StyleSheet } from 'react-native';

import Consent from '../../app/consent';
import { DISCLAIMER } from '../../src/auth/consent';
import { LanguageProvider } from '../../src/i18n';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace }) }));

const mockStore = new Map<string, string>();
let mockWritesFail = false;
let mockWriting: Promise<void> | null = null;
jest.mock('expo-secure-store', () => ({
  getItem: jest.fn((name: string) => mockStore.get(name) ?? null),
  getItemAsync: jest.fn(async (name: string) => mockStore.get(name) ?? null),
  setItemAsync: jest.fn(async (name: string, value: string) => {
    if (mockWritesFail) throw new Error('Keystore unavailable');
    if (name === 'consentAt' && mockWriting) await mockWriting;
    mockStore.set(name, value);
  }),
  deleteItemAsync: jest.fn(async (name: string) => void mockStore.delete(name)),
}));

/** Opens the screen; `language` is what was chosen on this phone before, if anything. */
async function renderConsent(language: string | null = 'English') {
  if (language !== null) mockStore.set('appLanguage', language);
  await render(
    <LanguageProvider>
      <ThemeProvider>
        <Consent />
      </ThemeProvider>
    </LanguageProvider>,
  );
  return userEvent.setup();
}

const popup = () => screen.getByTestId('consent-popup');
const agree = (name = 'I understand') => screen.getByRole('button', { name });

beforeEach(() => {
  mockReplace.mockReset();
  mockStore.clear();
  mockWritesFail = false;
  mockWriting = null;
});

describe('the first question', () => {
  it('is which language, before any other words, asked in Hindi and in English', async () => {
    await renderConsent(null);

    expect(screen.getByText('भाषा चुनें')).toBeOnTheScreen();
    expect(screen.getByText('Choose your language')).toBeOnTheScreen();
    expect(screen.queryByTestId('consent-popup')).not.toBeOnTheScreen();
    for (const name of [/^English\./, /^Hinglish\./, /^हिन्दी\./]) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
  });

  it('is answered with one tap: the disclaimer opens in that language, which is remembered', async () => {
    const user = await renderConsent(null);

    await user.press(screen.getByRole('button', { name: /^हिन्दी\./ }));

    expect(within(popup()).getByRole('header', { name: 'शुरू करने से पहले' })).toBeOnTheScreen();
    expect(agree('ठीक है, समझ आ गया')).toBeOnTheScreen();
    expect(mockStore.get('appLanguage')).toBe('Hindi');
  });

  it('is not asked again once it was answered', async () => {
    await renderConsent('Hinglish');

    expect(screen.queryByText('Choose your language')).not.toBeOnTheScreen();
    expect(agree('Theek hai, samajh aa gaya')).toBeOnTheScreen();
  });

  it('can be answered again from the disclaimer', async () => {
    const user = await renderConsent('Hindi');

    await user.press(screen.getByRole('button', { name: 'भाषा बदलें' }));
    await user.press(screen.getByRole('button', { name: /^English\./ }));

    expect(agree()).toBeOnTheScreen();
  });

  /** Presses the phone's Back; false means nobody took it, and it leaves the app. */
  function phoneBack() {
    const listeners: (() => unknown)[] = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_name, handler) => {
      const listener = () => handler({} as never);
      listeners.push(listener);
      return { remove: () => void listeners.splice(listeners.indexOf(listener), 1) };
    });
    return async () => {
      let used = false;
      await act(async () => {
        used = [...listeners].reverse().some((listener) => listener() === true);
      });
      return used;
    };
  }

  it("is where the phone's Back goes from the disclaimer, the first time", async () => {
    const back = phoneBack();
    const user = await renderConsent(null);
    await user.press(screen.getByRole('button', { name: /^English\./ }));

    expect(await back()).toBe(true);
    expect(screen.getByText('Choose your language')).toBeOnTheScreen();
    expect(await back()).toBe(false); // the first page: Back leaves the app
    jest.restoreAllMocks();
  });

  it("goes back to the disclaimer with the phone's Back when it was opened from there", async () => {
    const back = phoneBack();
    const user = await renderConsent('English'); // chosen in an earlier run, the disclaimer not yet agreed

    await user.press(screen.getByRole('button', { name: 'Change language' }));
    expect(screen.getByText('Choose your language')).toBeOnTheScreen();

    expect(await back()).toBe(true);
    expect(agree()).toBeOnTheScreen();
    expect(await back()).toBe(false);
    jest.restoreAllMocks();
  });
});

describe('the disclaimer', () => {
  it('is a popup the person must answer, in the exact words', async () => {
    await renderConsent();

    expect(popup().props.accessibilityViewIsModal).toBe(true);
    expect(within(popup()).getByText(DISCLAIMER)).toBeOnTheScreen();
    expect(agree()).toHaveStyle({ minHeight: tokens.touch + tokens.space[2] });
  });

  it.each([
    ['Hindi', /योग्य डॉक्टर.*112/],
    ['Hinglish', /qualified doctor se.*112/],
  ])('in %s says it in that language, with the exact English under it', async (language, words) => {
    await renderConsent(language);

    expect(within(popup()).getByText(words)).toBeOnTheScreen();
    expect(within(popup()).getByText(DISCLAIMER)).toBeOnTheScreen();
  });

  // With the biggest text the words are taller than the screen, and nobody could get past it.
  it('scrolls its words and keeps the button under them, always in reach', async () => {
    await renderConsent();

    const words = screen.getByTestId('consent-words');
    expect(within(words).getByText(DISCLAIMER)).toBeOnTheScreen();
    expect(within(words).queryByRole('button', { name: 'I understand' })).toBeNull();
    // The words give way, not the button.
    expect(StyleSheet.flatten(words.props.style).flexShrink).toBe(1);
    expect(StyleSheet.flatten(popup().props.style).flexShrink).toBe(1);
  });

  it('keeps the logo behind it from a screen reader', async () => {
    await renderConsent();

    expect(screen.queryByText('sukoon')).toBeNull();
    expect(screen.getByText('sukoon', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('records consent and goes back to the gate when the button is pressed', async () => {
    const user = await renderConsent();

    await user.press(agree());

    expect(Date.parse(mockStore.get('consentAt') as string)).not.toBeNaN();
    expect(mockReplace).toHaveBeenCalledWith('/');
  });

  it('is agreed to once, however often the button is pressed', async () => {
    let finish!: () => void;
    mockWriting = new Promise((resolve) => (finish = resolve));
    const user = await renderConsent();

    await user.press(agree());
    await user.press(agree());
    await act(async () => finish());

    expect(mockReplace).toHaveBeenCalledTimes(1);
  });

  it('says so, and stays put, when consent cannot be saved', async () => {
    const user = await renderConsent();
    mockWritesFail = true;

    await user.press(agree());

    expect(screen.getByRole('alert', { name: "Couldn't save that. Please try again." })).toBeOnTheScreen();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(agree()).toBeEnabled(); // and it can be tried again
  });
});
