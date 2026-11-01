// ThemeSync brings the saved Dark / Light / Phone choice back once the account's database is open.
// It runs against a real in-memory database. It only reads: it must never write the choice back.

import { Text as NativeText } from 'react-native';
import { act, render, screen, waitFor } from '@testing-library/react-native';

import type { OpenDb } from '../../src/db/Db';
import { getSetting, setSetting } from '../../src/db/settings';
import { ThemeProvider, useTheme, type ThemeMode } from '../../src/theme/ThemeProvider';
import { ThemeSync } from '../../src/theme/ThemeSync';
import { closeDb, freshDb } from '../screens/currentDb';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./../screens/currentDb').dbProviderMock);
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: jest.fn(),
}));
const mockUseColorScheme = jest.requireMock('react-native/Libraries/Utilities/useColorScheme')
  .default as jest.Mock;

let db: OpenDb;

/** Shows the theme the app is in right now. */
function Probe() {
  const { mode, preference, easyReading } = useTheme();
  return <NativeText testID="probe">{`${mode}/${preference}/${easyReading ? 'easy' : 'plain'}`}</NativeText>;
}

async function renderSync(initialMode?: ThemeMode, onModeChange?: (mode: ThemeMode) => void) {
  return render(
    <ThemeProvider initialMode={initialMode} onModeChange={onModeChange}>
      <ThemeSync />
      <Probe />
    </ThemeProvider>,
  );
}

const shown = () => screen.getByTestId('probe').props.children as string;

beforeEach(async () => {
  db = await freshDb();
  mockUseColorScheme.mockReturnValue('dark');
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('ThemeSync', () => {
  it('applies a saved light choice', async () => {
    await setSetting(db, 'appearance', 'light');
    await renderSync();

    await waitFor(() => expect(shown()).toBe('light/light/plain'));
  });

  it('applies a saved "Phone setting", and then follows the phone', async () => {
    mockUseColorScheme.mockReturnValue('light');
    await setSetting(db, 'appearance', 'system');
    await renderSync();

    await waitFor(() => expect(shown()).toBe('light/system/plain'));
  });

  it('applies a saved dark choice over a light start', async () => {
    await setSetting(db, 'appearance', 'dark');
    await renderSync('light');

    await waitFor(() => expect(shown()).toBe('dark/dark/plain'));
  });

  it('goes back to dark, the default, when this account has saved nothing', async () => {
    // The last person on this phone chose light; this person has chosen nothing.
    await renderSync('light');

    await waitFor(() => expect(shown()).toBe('dark/dark/plain'));
  });

  it('goes to dark when what is saved is not a choice it knows', async () => {
    await setSetting(db, 'appearance', 'sepia');
    await renderSync('light');

    await waitFor(() => expect(shown()).toBe('dark/dark/plain'));
  });

  it('does not write the choice back, and does not report it as a change', async () => {
    await setSetting(db, 'appearance', 'light');
    const run = jest.spyOn(db, 'run');
    const onModeChange = jest.fn();
    await renderSync(undefined, onModeChange);

    await waitFor(() => expect(shown()).toBe('light/light/plain'));
    expect(run).not.toHaveBeenCalled();
    expect(onModeChange).not.toHaveBeenCalled();
    expect(await getSetting(db, 'appearance')).toBe('light');
  });

  it('reads each setting once, not on every render', async () => {
    await setSetting(db, 'appearance', 'light');
    const first = jest.spyOn(db, 'first');
    await renderSync();
    await waitFor(() => expect(shown()).toBe('light/light/plain'));

    await act(async () => {});

    expect(first).toHaveBeenCalledTimes(2); // appearance, easyReading
  });

  it('keeps the look it has, and carries on, when the choice cannot be read', async () => {
    jest.spyOn(db, 'first').mockRejectedValue(new Error('disk error'));
    await renderSync('light');

    await act(async () => {});

    expect(shown()).toBe('light/light/plain');
  });

  it('turns Easy reading on when it was saved on, and off for nothing or something unknown', async () => {
    await setSetting(db, 'easyReading', 'on');
    const first = await renderSync();
    await waitFor(() => expect(shown()).toBe('dark/dark/easy'));
    first.unmount();

    await setSetting(db, 'easyReading', 'huge');
    const second = await renderSync();
    await act(async () => {});
    expect(shown()).toBe('dark/dark/plain');
    second.unmount();
  });

  it('draws nothing of its own', async () => {
    const { toJSON } = await render(
      <ThemeProvider>
        <ThemeSync />
      </ThemeProvider>,
    );

    expect(toJSON()).toBeNull();
  });
});
