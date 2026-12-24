// The app's language from the first screen to a signed-in account: the choice is held in memory,
// kept on the phone for the screens that have no database, and joined to the account's settings.

import { I18nManager, Text as NativeText } from 'react-native';
import { act, render, screen, waitFor } from '@testing-library/react-native';

import type { OpenDb } from '../../src/db/Db';
import { getSetting, setSetting } from '../../src/db/settings';
import type { Lang } from '../../src/domain/types';
import { LanguageProvider, LanguageSync, useLang, useLangChosen, useRestoreLang, useSetLang } from '../../src/i18n';
import { closeDb, freshDb } from '../screens/currentDb';
import { keystore, stored } from './fakeSecureStore';

jest.mock('../../src/db/DbProvider', () => ({
  ...jest.requireActual('../screens/currentDb').dbProviderMock,
  useAccountId: () => mockAccount.id,
}));
jest.mock('expo-secure-store', () => jest.requireActual('./fakeSecureStore').secureStoreMock);

const mockAccount = { id: 'papa' };
const KEY = 'appLanguage';
const UNSAVED = 'appLanguageUnsaved';
let db: OpenDb;
let setLang: (lang: Lang) => Promise<boolean>;
let restoreLang: (lang: Lang) => void;

function Probe() {
  const lang = useLang();
  const chosen = useLangChosen();
  setLang = useSetLang();
  restoreLang = useRestoreLang();
  return <NativeText testID="probe">{`${lang}/${chosen ? 'chosen' : 'not chosen'}`}</NativeText>;
}

/** The app before anyone signs in, or with an account open. */
const app = (signedIn: boolean, initialLang?: Lang) => (
  <LanguageProvider initialLang={initialLang}>
    {signedIn && <LanguageSync />}
    <Probe />
  </LanguageProvider>
);

const shown = () => screen.getByTestId('probe').props.children as string;
const settle = () => act(async () => {});

beforeEach(async () => {
  stored.clear();
  keystore.broken = false;
  mockAccount.id = 'papa';
  db = await freshDb();
  jest
    .spyOn(I18nManager, 'getConstants')
    .mockReturnValue({ isRTL: false, doLeftAndRightSwapInRTL: true, localeIdentifier: 'en_IN' });
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('LanguageProvider', () => {
  it('starts in English, not chosen, on a phone that is not in Hindi', async () => {
    await render(app(false));
    expect(shown()).toBe('English/not chosen');
  });

  it('starts in Hindi on a Hindi phone', async () => {
    jest
      .spyOn(I18nManager, 'getConstants')
      .mockReturnValue({ isRTL: false, doLeftAndRightSwapInRTL: true, localeIdentifier: 'hi_IN' });
    await render(app(false));
    expect(shown()).toBe('Hindi/not chosen');
  });

  it('starts in the language chosen on this phone, from the first frame', async () => {
    stored.set(KEY, 'Hinglish');
    await render(app(false));
    expect(shown()).toBe('Hinglish/chosen');
  });

  it('ignores a damaged choice', async () => {
    stored.set(KEY, 'Klingon');
    await render(app(false));
    expect(shown()).toBe('English/not chosen');
  });

  it('changes at once and remembers it on the phone', async () => {
    await render(app(false));
    await act(async () => {
      expect(await setLang('Hindi')).toBe(true);
    });
    expect(shown()).toBe('Hindi/chosen');
    expect(stored.get(KEY)).toBe('Hindi');
  });

  it('still changes on a phone whose keystore does not work', async () => {
    keystore.broken = true;
    await render(app(false));
    await act(async () => {
      expect(await setLang('Hindi')).toBe(true);
    });
    expect(shown()).toBe('Hindi/chosen');
  });

  it('keeps the same setter across renders', async () => {
    await render(app(false));
    const before = setLang;
    await act(async () => void (await setLang('Hindi')));
    expect(setLang).toBe(before);
  });

  it('needs no provider in a test: English, and a setter that does nothing', async () => {
    await render(<Probe />);
    expect(shown()).toBe('English/not chosen');
    await act(async () => void (await setLang('Hindi')));
    expect(shown()).toBe('English/not chosen');
  });
});

describe('LanguageSync', () => {
  it("brings back the account's language, and the phone remembers it for the error screen", async () => {
    await setSetting(db, 'language', 'Hindi');
    await render(app(true));
    await waitFor(() => expect(shown()).toBe('Hindi/chosen'));
    expect(stored.get(KEY)).toBe('Hindi');
  });

  it('saves nothing while nobody has chosen, so the app stays as it was after an update', async () => {
    const run = jest.spyOn(db, 'run');
    await render(app(true));
    await settle();
    expect(shown()).toBe('English/not chosen');
    expect(run).not.toHaveBeenCalled();
  });

  it('gives a new account the language picked before signing in, even over an older saved one', async () => {
    await setSetting(db, 'language', 'English');
    const view = await render(app(false));
    await act(async () => void (await setLang('Hindi')));
    await view.rerender(app(true));
    await waitFor(async () => expect(await getSetting(db, 'language')).toBe('Hindi'));
    expect(shown()).toBe('Hindi/chosen');
    await waitFor(() => expect(stored.has(UNSAVED)).toBe(false));
  });

  // Fetching the code from the mail app can take long enough for Android to close Sukoon.
  it('still gives it that language when the app was closed between picking and signing in', async () => {
    await setSetting(db, 'language', 'English');
    const first = await render(app(false));
    await act(async () => void (await setLang('Hindi')));
    await first.unmount();

    const again = await render(app(false));
    expect(shown()).toBe('Hindi/chosen');
    await again.rerender(app(true));
    await waitFor(async () => expect(await getSetting(db, 'language')).toBe('Hindi'));
    expect(shown()).toBe('Hindi/chosen');
  });

  it('shows the phone\'s language to a second person without saving it as their choice', async () => {
    await setSetting(db, 'language', 'Hindi');
    const view = await render(app(true));
    await waitFor(() => expect(shown()).toBe('Hindi/chosen'));
    await view.rerender(app(false)); // signed out
    db = await freshDb(); // someone who has never chosen
    mockAccount.id = 'mummy';
    await view.rerender(app(true));
    await settle();
    expect(shown()).toBe('Hindi/chosen');
    expect(await getSetting(db, 'language')).toBeNull();
  });

  it('saves a choice made while signed in to the account', async () => {
    await render(app(true));
    await settle();
    await act(async () => {
      expect(await setLang('Hindi')).toBe(true);
    });
    expect(await getSetting(db, 'language')).toBe('Hindi');
  });

  it('says so when the account could not save it, and still shows the choice', async () => {
    await render(app(true));
    await settle();
    jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));
    await act(async () => {
      expect(await setLang('Hindi')).toBe(false);
    });
    expect(shown()).toBe('Hindi/chosen');
  });

  it('saves it the next time the app opens when the account could not save it', async () => {
    await setSetting(db, 'language', 'English');
    const view = await render(app(true));
    await waitFor(() => expect(shown()).toBe('English/chosen'));
    const run = jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));
    await act(async () => void (await setLang('Hindi')));
    await view.unmount();
    run.mockRestore();

    await render(app(true));
    await waitFor(async () => expect(await getSetting(db, 'language')).toBe('Hindi'));
    expect(shown()).toBe('Hindi/chosen');
  });

  it("keeps a choice one account could not save out of another person's account", async () => {
    const view = await render(app(true));
    await settle();
    const run = jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));
    await act(async () => void (await setLang('Hindi')));
    await view.rerender(app(false));
    run.mockRestore();
    db = await freshDb();
    await setSetting(db, 'language', 'English');
    mockAccount.id = 'mummy';
    await view.rerender(app(true));
    await waitFor(() => expect(shown()).toBe('English/chosen'));
    expect(await getSetting(db, 'language')).toBe('English');
  });

  it('saves the last of two quick choices', async () => {
    await render(app(true));
    await settle();
    await act(async () => void (await Promise.all([setLang('Hindi'), setLang('Hinglish')])));
    expect(shown()).toBe('Hinglish/chosen');
    expect(await getSetting(db, 'language')).toBe('Hinglish');
    expect(stored.has(UNSAVED)).toBe(false);
  });

  it("does not carry one person's choice over the next person's saved language", async () => {
    const view = await render(app(true));
    await settle();
    await act(async () => void (await setLang('Hindi')));
    await view.rerender(app(false)); // signed out
    db = await freshDb(); // someone else's database
    await setSetting(db, 'language', 'English');
    await view.rerender(app(true));
    await waitFor(() => expect(shown()).toBe('English/chosen'));
    expect(await getSetting(db, 'language')).toBe('English');
  });

  it('lets a choice made while the saved one is still being read win', async () => {
    let answer: (row: { value: string }) => void = () => undefined;
    jest.spyOn(db, 'first').mockReturnValue(new Promise((resolve) => (answer = resolve as typeof answer)));
    await render(app(true));
    await act(async () => void (await setLang('Hindi')));
    await act(async () => answer({ value: 'English' }));
    expect(shown()).toBe('Hindi/chosen');
  });

  it('keeps the language showing when the saved one cannot be read', async () => {
    jest.spyOn(db, 'first').mockRejectedValue(new Error('disk error'));
    await render(app(true));
    await settle();
    expect(shown()).toBe('English/not chosen');
  });

  it('puts a language that came with a backup in place without saving it again', async () => {
    await render(app(true));
    await settle();
    const run = jest.spyOn(db, 'run');
    await act(async () => restoreLang('Hindi'));
    expect(shown()).toBe('Hindi/chosen');
    expect(run).not.toHaveBeenCalled();
  });

  it('lets a language that came with a backup replace a choice that was never saved', async () => {
    await render(app(true));
    await settle();
    jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));
    await act(async () => void (await setLang('Hindi')));
    await act(async () => restoreLang('Hinglish'));
    expect(shown()).toBe('Hinglish/chosen');
    expect(stored.has(UNSAVED)).toBe(false);
  });
});
