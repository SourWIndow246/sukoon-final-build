// The tab shell: the real tab layout with its five screens and the custom bar.

import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { testRouter } from 'expo-router/testing-library';

import { closeDb, freshDb } from './currentDb';
import { renderScreens, tabRoutes } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);
// Settings asks the session to sign out; nobody signs out here, so a signed-in stand-in will do.
jest.mock('../../src/auth/SessionProvider', () => ({
  useSession: () => ({ userId: 'user-1', loading: false, signOut: jest.fn() }),
}));

beforeEach(async () => {
  await freshDb();
});

afterEach(async () => {
  await closeDb();
});

describe('tab shell', () => {
  it('shows the five tabs in order, with the one being viewed selected', async () => {
    await renderScreens(tabRoutes, '/family');

    await screen.findByRole('header', { name: 'Who is not feeling well today?' });
    expect(screen.getAllByRole('tab').map((tab) => tab.props.accessibilityLabel)).toEqual([
      'Home',
      'Family',
      'Care chat',
      'History',
      'Settings',
    ]);
    expect(screen.getByRole('tab', { name: 'Family' })).toBeSelected();
  });

  it('opens the Care chat tab, which asks who is unwell', async () => {
    await renderScreens(tabRoutes, '/family');
    await screen.findByRole('header', { name: 'Who is not feeling well today?' });

    await fireEvent.press(screen.getByRole('tab', { name: 'Care chat' }));

    await waitFor(() => expect(screen).toHavePathname('/chat'));
    expect(await screen.findByRole('header', { name: 'Who is unwell?' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Care chat' })).toBeSelected();
  });

  it.each([
    ['History', '/history', 'Your health story.'],
    ['Settings', '/settings', 'Settings'],
  ])('opens the %s tab with its heading', async (tab, pathname, heading) => {
    await renderScreens(tabRoutes, '/family');
    await screen.findByRole('header', { name: 'Who is not feeling well today?' });

    await fireEvent.press(screen.getByRole('tab', { name: tab }));

    await waitFor(() => expect(screen).toHavePathname(pathname));
    expect(await screen.findByRole('header', { name: heading })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: tab })).toBeSelected();
  });

  it('goes back to the tab you came from, and then leaves the app, not to Home', async () => {
    await renderScreens(tabRoutes, '/family');
    await screen.findByRole('header', { name: 'Who is not feeling well today?' });
    await fireEvent.press(screen.getByRole('tab', { name: 'Settings' }));
    await waitFor(() => expect(screen).toHavePathname('/settings'));

    await testRouter.back('/family');

    expect(testRouter.canGoBack()).toBe(false);
  });
});
