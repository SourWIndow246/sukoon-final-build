// Settings: the real tab under the real tab layout, with real expo-router navigation and a real
// in-memory database. Sign-out is the session's, so it is a mock here; that the app then lands on
// the sign-in screen is the route guard's job and is proved in tests/auth/settingsSignOut.test.tsx.

import { Text as NativeText } from 'react-native';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { testRouter } from 'expo-router/testing-library';

import { DISCLAIMER } from '../../src/auth/consent';
import { readStartLanguage } from '../../src/chat/careSession';
import type { OpenDb } from '../../src/db/Db';
import { getSetting, setSetting } from '../../src/db/settings';
import { tokens } from '../../src/theme/tokens';
import { deleted, files, resetFiles, stuck } from '../export/fakeFileSystem';
import { closeDb, freshDb } from './currentDb';
import { renderScreens, tabRoutes } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);

const mockSignOut = jest.fn();
jest.mock('../../src/auth/SessionProvider', () => ({
  useSession: () => ({ userId: 'user-1', loading: false, signOut: mockSignOut }),
}));

let db: OpenDb;

function PaywallStandIn() {
  return <NativeText>Paywall stand-in</NativeText>;
}

const routes = { ...tabRoutes, paywall: PaywallStandIn };

async function openSettings() {
  const view = await renderScreens(routes, '/settings');
  await screen.findByRole('header', { name: 'Settings' });
  return view;
}

beforeEach(async () => {
  db = await freshDb();
  resetFiles();
  mockSignOut.mockReset().mockResolvedValue(undefined);
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Settings: what is on the page', () => {
  it('has a heading for each part, in order', async () => {
    await openSettings();
    await screen.findByRole('header', { name: 'Plan' }); // language and plan appear once they are read

    const headings = screen.getAllByRole('header').map((heading) => heading.props.children);
    expect(headings).toEqual([
      'Settings',
      'Appearance',
      'Easy reading',
      'Voice',
      'Use local weather',
      'Smart chat (AI)',
      'Chat language',
      'Plan',
      'Backup',
      'Demo',
      'About Sukoon',
    ]);
    expect(screen.getByRole('tab', { name: 'Settings' })).toBeSelected();
  });

  it('Log out is the first section', async () => {
    await openSettings();

    const [first] = screen.getAllByRole('button').filter((button) => {
      const name = button.props.accessibilityLabel;
      return ['Log out', 'Dark', 'Light', 'Phone setting'].includes(name);
    });
    expect(first.props.accessibilityLabel).toBe('Log out');
  });
});

describe('Settings: Appearance', () => {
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

    expect(await screen.findByText('Could not save your choice. Please try again.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Dark' })).toBeSelected();
    expect(screen.getByRole('header', { name: 'Settings' })).toHaveStyle({ color: tokens.color.dark.text });
  });
});

describe('Settings: Chat language', () => {
  it('explains what it does, and offers English, Hinglish and Hindi', async () => {
    await openSettings();

    expect(screen.getByText('Sukoon will start new chats in this language.')).toBeOnTheScreen();
    for (const name of ['English', 'Hinglish', 'Hindi']) {
      expect(screen.getByRole('button', { name })).toBeOnTheScreen();
    }
  });

  it('starts on Hinglish, which is what a new chat starts in when nothing was chosen', async () => {
    await openSettings();

    expect(await screen.findByRole('button', { name: 'Hinglish' })).toBeSelected();
    expect(await readStartLanguage(db)).toBe('Hinglish');
  });

  it('shows the language that was saved', async () => {
    await setSetting(db, 'language', 'Hindi');
    await openSettings();

    await waitFor(() => expect(screen.getByRole('button', { name: 'Hindi' })).toBeSelected());
    expect(screen.getByRole('button', { name: 'Hinglish' })).not.toBeSelected();
  });

  it.each(['English', 'Hindi', 'Hinglish'] as const)(
    'saves %s, and that is the language the care chat starts in',
    async (language) => {
      await setSetting(db, 'language', language === 'English' ? 'Hindi' : 'English');
      await openSettings();
      await waitFor(() =>
        expect(screen.getByRole('button', { name: language === 'English' ? 'Hindi' : 'English' })).toBeSelected(),
      );

      await fireEvent.press(screen.getByRole('button', { name: language }));

      await waitFor(() => expect(screen.getByRole('button', { name: language })).toBeSelected());
      expect(await getSetting(db, 'language')).toBe(language);
      expect(await readStartLanguage(db)).toBe(language);
    },
  );

  it('keeps the old choice, and says so, when the new one could not be saved', async () => {
    await setSetting(db, 'language', 'English');
    await openSettings();
    await waitFor(() => expect(screen.getByRole('button', { name: 'English' })).toBeSelected());
    jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));

    await fireEvent.press(screen.getByRole('button', { name: 'Hindi' }));

    expect(await screen.findByText('Could not save your choice. Please try again.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'English' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Hindi' })).not.toBeSelected();
  });
});

describe('Settings: Plan', () => {
  const planSwitch = () => screen.getByRole('switch', { name: 'Sukoon Plus, demo — no money is charged' });

  it('says Free, with the switch off, and says plainly that nothing is charged', async () => {
    await openSettings();

    expect(await screen.findByText('Free')).toBeOnTheScreen();
    expect(planSwitch()).not.toBeChecked();
    expect(screen.getByText('Demo — no money is charged.')).toBeOnTheScreen();
    expect(screen.queryByText('Plus (demo)')).not.toBeOnTheScreen();
  });

  it('says Plus (demo), with the switch on, when Plus is on', async () => {
    await setSetting(db, 'plus', '1');
    await openSettings();

    expect(await screen.findByText('Plus (demo)')).toBeOnTheScreen();
    expect(planSwitch()).toBeChecked();
    expect(screen.queryByText('Free')).not.toBeOnTheScreen();
  });

  it('turns Plus on by way of the paywall, and changes nothing itself', async () => {
    await openSettings();
    await screen.findByText('Free');

    await fireEvent.press(planSwitch());

    await waitFor(() => expect(screen).toHavePathname('/paywall'));
    expect(await getSetting(db, 'plus')).toBeNull();
  });

  it('shows Plus when the person comes back from the paywall having turned it on', async () => {
    await openSettings();
    await screen.findByText('Free');
    await fireEvent.press(planSwitch());
    await waitFor(() => expect(screen).toHavePathname('/paywall'));

    await setSetting(db, 'plus', '1');
    await testRouter.back();

    expect(await screen.findByText('Plus (demo)')).toBeOnTheScreen();
    expect(planSwitch()).toBeChecked();
  });

  it('asks before turning Plus off, and a "no" changes nothing', async () => {
    await setSetting(db, 'plus', '1');
    await openSettings();
    await screen.findByText('Plus (demo)');

    await fireEvent.press(planSwitch());

    expect(await screen.findByText('Turn off Plus? You will go back to the free plan. Nothing is deleted.')).toBeOnTheScreen();
    expect(await getSetting(db, 'plus')).toBe('1');

    await fireEvent.press(screen.getByRole('button', { name: 'No, keep Plus' }));

    await waitFor(() =>
      expect(screen.queryByText('Turn off Plus? You will go back to the free plan. Nothing is deleted.')).not.toBeOnTheScreen(),
    );
    expect(await getSetting(db, 'plus')).toBe('1');
    expect(screen.getByText('Plus (demo)')).toBeOnTheScreen();
    expect(screen).toHavePathname('/settings');
  });

  it('turns Plus off, saving 0, once it is confirmed', async () => {
    await setSetting(db, 'plus', '1');
    await openSettings();
    await screen.findByText('Plus (demo)');

    await fireEvent.press(planSwitch());
    await fireEvent.press(await screen.findByRole('button', { name: 'Yes, turn off Plus' }));

    expect(await screen.findByText('Free')).toBeOnTheScreen();
    expect(await getSetting(db, 'plus')).toBe('0');
    expect(planSwitch()).not.toBeChecked();
    expect(await screen.findByText('Plus is off (demo)')).toBeOnTheScreen();
  });

  it('stays on Plus, and says so in the sheet, when it could not be turned off', async () => {
    await setSetting(db, 'plus', '1');
    await openSettings();
    await screen.findByText('Plus (demo)');
    await fireEvent.press(planSwitch());
    const yes = await screen.findByRole('button', { name: 'Yes, turn off Plus' });
    jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));

    await fireEvent.press(yes);

    expect(await screen.findByText('Could not turn off Plus. Please try again.')).toBeOnTheScreen();
    expect(await getSetting(db, 'plus')).toBe('1');
    // Still asking, and Plus is still on, so the person can try again or say no.
    expect(screen.getByRole('button', { name: 'No, keep Plus' })).toBeOnTheScreen();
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
