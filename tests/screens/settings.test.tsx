// Settings: the real tab under the real tab layout, with real expo-router navigation and a real
// in-memory database. Sign-out is the session's, so it is a mock here; that the app then lands on
// the sign-in screen is the route guard's job and is proved in tests/auth/settingsSignOut.test.tsx.


import { Dimensions, Linking } from 'react-native';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { AuthProblem } from '../../src/auth/authCopy';
import { DISCLAIMER } from '../../src/auth/consent';
import { readStartLanguage } from '../../src/chat/careSession';
import type { OpenDb } from '../../src/db/Db';
import { getSetting, setSetting } from '../../src/db/settings';
import { LANGUAGE_NAMES } from '../../src/i18n';
import { deleteAccount, languageTitle, settingsTitle, signOut } from '../../src/settings/settingsCopy';
import { tokens } from '../../src/theme/tokens';
import { tabLabels } from '../../src/ui/TabBar';
import { deleted, files, resetFiles, stuck } from '../export/fakeFileSystem';
import { closeDb, freshDb } from './currentDb';
import { layoutIn, renderScreens, tabRoutes } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);

const mockSignOut = jest.fn();
const mockDeleteAccount = jest.fn();
jest.mock('../../src/auth/SessionProvider', () => ({
  useSession: () => ({ userId: 'user-1', loading: false, signOut: mockSignOut, deleteAccount: mockDeleteAccount }),
}));

let db: OpenDb;

const routes = tabRoutes;

const wholePhone = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
function phone(over: { width: number; fontScale: number }) {
  Dimensions.set({ ...wholePhone, window: { ...wholePhone.window, ...over } });
}

async function openSettings() {
  const view = await renderScreens(routes, '/settings');
  await screen.findByRole('header', { name: 'Settings' });
  return view;
}

beforeEach(async () => {
  db = await freshDb();
  resetFiles();
  mockSignOut.mockReset().mockResolvedValue(undefined);
  mockDeleteAccount.mockReset().mockResolvedValue(undefined);
});

afterEach(async () => {
  jest.restoreAllMocks();
  Dimensions.set(wholePhone);
  await closeDb();
});

describe('Settings: what is on the page', () => {
  it('has a heading for each part, in order', async () => {
    await openSettings();
    await screen.findByRole('header', { name: 'Language' });

    const headings = screen.getAllByRole('header').map((heading) => heading.props.children);
    expect(headings).toEqual([
      'Settings',
      'Language',
      'Look and text size',
      'What care chats may use',
      'Backup',
      'Sample family',
      'About Sukoon',
      'Your account',
    ]);
    expect(screen.getByRole('tab', { name: 'Settings' })).toBeSelected();
  });

  it.each(['English', 'Hinglish', 'Hindi'] as const)('starts with the language, each in its own words, when the app is in %s', async (lang) => {
    await setSetting(db, 'language', lang);
    await renderScreens({ ...routes, _layout: layoutIn(lang) }, '/settings');
    await screen.findByRole('header', { name: languageTitle(lang) });

    const names = screen.getAllByRole('button').map((button) => button.props.accessibilityLabel);
    expect(names.slice(0, 3)).toEqual(['English', 'Hinglish', 'हिन्दी']);
    expect(names.slice(-2)).toEqual([signOut(lang), deleteAccount(lang)]);
  });

  it('is in Hindi from top to bottom', async () => {
    await setSetting(db, 'language', 'Hindi');
    await renderScreens({ ...routes, _layout: layoutIn('Hindi') }, '/settings');
    await screen.findByRole('header', { name: settingsTitle('Hindi') });
    await waitFor(() => expect(screen.getAllByText('बंद')).toHaveLength(4));

    const left = screen
      .getAllByText(/[a-z]/i)
      .map((text) => String(text.props.children).replace(/AI|Groq|Google|Drive|112/g, ''))
      .filter((text) => /[a-z]/i.test(text));
    expect(left).toEqual(['English', 'Hinglish']);
  });

  it.each([1, Math.fround(1.3), 2])('fits a small phone with text at %s: one thing to a line when it is large', async (fontScale) => {
    phone({ width: 320, fontScale });
    await openSettings();

    const large = fontScale > 1.2;
    expect(screen.queryByTestId('screen-backdrop', { includeHiddenElements: true }) === null).toBe(large);
    const row = screen.getByTestId('easy-reading-switch');
    expect(row).toHaveStyle({ flexDirection: large ? 'column' : 'row', minHeight: tokens.touch });
    // Nothing is cut short but the names of the tabs, which have two lines.
    const cut = screen.getAllByText(/./).filter((text) => text.props.numberOfLines !== undefined);
    expect(cut.map((text) => text.props.children)).toEqual(Object.values(tabLabels('English')));
  });
});

describe('Settings: the look', () => {
  it('offers Dark, Light and Phone setting, starting on Dark', async () => {
    await openSettings();

    for (const name of ['Dark', 'Light', 'Phone setting']) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
    expect(screen.getByRole('button', { name: 'Dark' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Light' })).not.toBeSelected();
  });

  it('saves the choice and applies it at once', async () => {
    await openSettings();
    expect(screen.getByRole('header', { name: 'Settings' })).toHaveStyle({ color: tokens.color.dark.text });

    await fireEvent.press(screen.getByRole('button', { name: 'Light' }));

    await waitFor(() => expect(screen.getByRole('button', { name: 'Light' })).toBeSelected());
    expect(screen.getByRole('button', { name: 'Dark' })).not.toBeSelected();
    expect(screen.getByRole('header', { name: 'Settings' })).toHaveStyle({ color: tokens.color.light.text });
    expect(await getSetting(db, 'appearance')).toBe('light');
  });

  it('saves "Phone setting" as system, and Dark again as dark', async () => {
    await openSettings();

    await fireEvent.press(screen.getByRole('button', { name: 'Phone setting' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Phone setting' })).toBeSelected());
    expect(await getSetting(db, 'appearance')).toBe('system');

    await fireEvent.press(screen.getByRole('button', { name: 'Dark' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Dark' })).toBeSelected());
    expect(await getSetting(db, 'appearance')).toBe('dark');
  });

  it('keeps the look as it was, and says so, when the choice could not be saved', async () => {
    await openSettings();
    jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));

    await fireEvent.press(screen.getByRole('button', { name: 'Light' }));

    expect(await screen.findByText('Your choice was not saved. Please try again.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Dark' })).toBeSelected();
    expect(screen.getByRole('header', { name: 'Settings' })).toHaveStyle({ color: tokens.color.dark.text });
  });
});

describe('Settings: Language', () => {
  const openWithLanguage = () => renderScreens({ ...routes, _layout: layoutIn('English') }, '/settings');
  const choice = (name: string) => screen.getByRole('button', { name });

  it('offers English, Hinglish and Hindi, each in its own words, with the one in use chosen', async () => {
    await openWithLanguage();

    expect(await screen.findByText('Sukoon speaks this language, and new chats start in it.')).toBeOnTheScreen();
    expect(choice('English')).toBeSelected();
    expect(choice('Hinglish')).not.toBeSelected();
    expect(choice('हिन्दी')).not.toBeSelected();
  });

  it('shows the language saved for the account', async () => {
    await setSetting(db, 'language', 'Hindi');
    await openWithLanguage();

    await waitFor(() => expect(choice('हिन्दी')).toBeSelected());
    expect(screen.getByRole('header', { name: 'भाषा' })).toBeOnTheScreen();
  });

  it.each([
    ['English', 'Hindi', 'English', 'Language', 'Settings'],
    ['हिन्दी', 'English', 'Hindi', 'भाषा', 'सेटिंग्स'],
    ['Hinglish', 'English', 'Hinglish', 'Bhasha', 'Settings'],
  ] as const)('changes the whole app to %s at once and saves it, for chats too', async (name, before, after, heading, tab) => {
    await setSetting(db, 'language', before);
    await openWithLanguage();
    await waitFor(() => expect(choice(LANGUAGE_NAMES[before])).toBeSelected());

    await fireEvent.press(choice(name));

    expect(await screen.findByRole('header', { name: heading })).toBeOnTheScreen();
    expect(choice(name)).toBeSelected();
    expect(screen.getByRole('tab', { name: tab })).toBeSelected();
    await act(async () => {}); // let the saving finish
    expect(await getSetting(db, 'language')).toBe(after);
    expect(await readStartLanguage(db)).toBe(after);
  });

  it('says so, in the new language, when the choice could not be saved, and keeps it on the phone', async () => {
    await openWithLanguage();
    await screen.findByRole('header', { name: 'Language' });
    jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));

    await fireEvent.press(choice('हिन्दी'));

    expect(await screen.findByText('आपकी पसंद सेव नहीं हुई। फिर से कोशिश करें।')).toBeOnTheScreen();
    expect(choice('हिन्दी')).toBeSelected();
  });
});

describe('Settings: no plan', () => {
  it('has no plan or Plus switch: everything is free', async () => {
    await openSettings();
    await screen.findByRole('header', { name: 'Language' });

    expect(screen.queryByRole('header', { name: 'Plan' })).not.toBeOnTheScreen();
    expect(screen.queryByText(/Plus/)).not.toBeOnTheScreen();
  });
});

describe('Settings: Your account', () => {
  const BODY =
    'This deletes your Sukoon account and everything Sukoon keeps on this phone: your family, check-ins, prescriptions and photos. It cannot be undone.';

  async function openDeleteSheet() {
    await openSettings();
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete my account' }));
    expect(await screen.findByText(BODY)).toBeOnTheScreen();
  }

  it('opens the privacy policy in the browser', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await openSettings();

    await fireEvent.press(await screen.findByRole('button', { name: 'Privacy policy' }));

    expect(open).toHaveBeenCalledWith('https://sourwindow246.github.io/sukoon-privacy/');
  });

  it('says when the page could not be opened', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser'));
    await openSettings();

    await fireEvent.press(screen.getByRole('button', { name: 'Privacy policy' }));

    expect(await screen.findByText('The page could not be opened. Check your internet and try again.')).toBeOnTheScreen();
  });

  it.each([
    ['हटाएँ', true],
    ['hatao', true],
    ['DELETE', true],
    ['वापस', false],
  ])('in Hindi, typing "%s" is accepted: %s', async (word, accepted) => {
    await setSetting(db, 'language', 'Hindi');
    await renderScreens({ ...routes, _layout: layoutIn('Hindi') }, '/settings');
    await fireEvent.press(await screen.findByRole('button', { name: deleteAccount('Hindi') }));

    await fireEvent.changeText(await screen.findByLabelText('पक्का करने के लिए “हटाएँ” लिखें'), word);

    const button = screen.getByRole('button', { name: 'सब कुछ हटाएँ' });
    if (accepted) expect(button).toBeEnabled();
    else expect(button).toBeDisabled();
  });

  it('says what deleting removes, and waits for DELETE to be typed', async () => {
    await openDeleteSheet();
    expect(screen.getByText('If you want to keep anything, close this and make a backup first.')).toBeOnTheScreen();

    expect(screen.getByRole('button', { name: 'Delete everything' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'delete');

    expect(screen.getByRole('button', { name: 'Delete everything' })).toBeEnabled();
    expect(mockDeleteAccount).not.toHaveBeenCalled();
  });

  it('deletes the account once confirmed', async () => {
    await openDeleteSheet();
    await fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');

    await fireEvent.press(screen.getByRole('button', { name: 'Delete everything' }));

    await waitFor(() => expect(mockDeleteAccount).toHaveBeenCalledTimes(1));
  });

  it('shows why it could not delete, and keeps the sheet open to try again', async () => {
    mockDeleteAccount.mockRejectedValue(new AuthProblem('noSignal'));
    await openDeleteSheet();
    await fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');

    await fireEvent.press(screen.getByRole('button', { name: 'Delete everything' }));

    expect(await screen.findByText("Couldn't reach the server. Check your internet and try again.")).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Delete everything' })).toBeEnabled();
  });

  it('changes nothing when the person keeps their account', async () => {
    await openDeleteSheet();

    await fireEvent.press(screen.getByRole('button', { name: 'Keep my account' }));

    await waitFor(() => expect(screen.queryByText(BODY)).not.toBeOnTheScreen());
    expect(mockDeleteAccount).not.toHaveBeenCalled();
  });
});

describe('Settings: About Sukoon', () => {
  it('shows the disclaimer, word for word', async () => {
    await openSettings();

    expect(screen.getByRole('header', { name: 'About Sukoon' })).toBeOnTheScreen();
    expect(screen.getByText(DISCLAIMER)).toBeOnTheScreen();
    expect(DISCLAIMER).toBe(
      'Sukoon is not a medical device and does not give diagnoses. Always consult a qualified doctor. In an emergency call 112.',
    );
  });
});

describe('Settings: Log out', () => {
  const QUESTION = "Log out of Sukoon? Your family's data stays on this phone.";

  it('asks first, in plain words, and does nothing until it is confirmed', async () => {
    await openSettings();

    await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));

    expect(await screen.findByText(QUESTION)).toBeOnTheScreen();
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('stays logged in on "No, stay logged in"', async () => {
    await openSettings();
    await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));

    await fireEvent.press(await screen.findByRole('button', { name: 'No, stay logged in' }));

    await waitFor(() => expect(screen.queryByText(QUESTION)).not.toBeOnTheScreen());
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('logs out once on "Yes, log out", and does not navigate anywhere itself', async () => {
    await openSettings();
    await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));

    await fireEvent.press(await screen.findByRole('button', { name: 'Yes, log out' }));

    await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
    // Moving to the sign-in screen is the route guard's job, once the session is gone.
    expect(screen).toHavePathname('/settings');
  });

  it('says so, and stays logged in, when signing out failed', async () => {
    mockSignOut.mockRejectedValue(new Error('storage error'));
    await openSettings();
    await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));

    await fireEvent.press(await screen.findByRole('button', { name: 'Yes, log out' }));

    expect(await screen.findByText("Couldn't log out. Please try again.")).toBeOnTheScreen();
    expect(screen).toHavePathname('/settings');
  });
  describe('and the report PDF it made', () => {
    const REPORT = 'file:///cache/Print/report-1.pdf';

    /** The phone has a report Sukoon made earlier, and Sukoon has it on its list. */
    async function haveMadeAReport() {
      files.add(REPORT);
      await setSetting(db, 'reportFiles', JSON.stringify([REPORT]));
    }

    async function confirmSignOut() {
      await openSettings();
      await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));
      await fireEvent.press(await screen.findByRole('button', { name: 'Yes, log out' }));
    }

    it('deletes it before the session ends, so the next account never inherits it', async () => {
      await haveMadeAReport();
      let deletedWhenSigningOut: string[] = [];
      mockSignOut.mockImplementation(async () => {
        deletedWhenSigningOut = [...deleted];
      });

      await confirmSignOut();

      await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
      expect(deletedWhenSigningOut).toEqual([REPORT]);
      expect(files.has(REPORT)).toBe(false);
      expect(await getSetting(db, 'reportFiles')).toBe('[]');
    });

    it('leaves a file that is not its own alone', async () => {
      await haveMadeAReport();
      files.add('file:///cache/Print/not-ours.pdf');

      await confirmSignOut();

      await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
      expect([...files]).toEqual(['file:///cache/Print/not-ours.pdf']);
    });

    it('still signs out when the file cannot be deleted', async () => {
      await haveMadeAReport();
      stuck.add(REPORT);

      await confirmSignOut();

      await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
      expect(files.has(REPORT)).toBe(true);
    });

    it('signs out as usual when no report was ever made', async () => {
      await confirmSignOut();

      await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
      expect(deleted).toEqual([]);
    });

    it('does not delete anything when the person says no', async () => {
      await haveMadeAReport();
      await openSettings();
      await fireEvent.press(screen.getByRole('button', { name: 'Log out' }));

      await fireEvent.press(await screen.findByRole('button', { name: 'No, stay logged in' }));

      await waitFor(() => expect(screen.queryByRole('button', { name: 'Yes, log out' })).not.toBeOnTheScreen());
      expect(files.has(REPORT)).toBe(true);
      expect(mockSignOut).not.toHaveBeenCalled();
    });
  });
});
