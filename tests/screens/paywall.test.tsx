// The Plus paywall: a modal that explains Plus, says plainly that it is a demo, and switches
// Plus on locally. No money moves and nothing leaves the phone.

import { Text as NativeText } from 'react-native';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useRouter } from 'expo-router';

import Paywall from '../../app/paywall';
import type { OpenDb } from '../../src/db/Db';
import { getSetting } from '../../src/db/settings';
import { closeDb, freshDb } from './currentDb';
import { renderScreens } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);

let db: OpenDb;

function Underneath() {
  const router = useRouter();
  return (
    <>
      <NativeText>Screen underneath</NativeText>
      <NativeText onPress={() => router.push('/paywall')}>Open the paywall</NativeText>
    </>
  );
}

async function openPaywall() {
  await renderScreens({ index: Underneath, paywall: Paywall }, '/');
  await fireEvent.press(await screen.findByText('Open the paywall'));
  await waitFor(() => expect(screen).toHavePathname('/paywall'));
}

beforeEach(async () => {
  db = await freshDb();
});

afterEach(async () => {
  await closeDb();
});

describe('Paywall copy', () => {
  it('has a title, three benefits and both prices', async () => {
    await openPaywall();

    expect(screen.getByRole('header', { name: 'Sukoon Plus' })).toBeOnTheScreen();
    expect(screen.getByText('Unlimited family members')).toBeOnTheScreen();
    expect(screen.getByText('Bloodline: see what runs in the family')).toBeOnTheScreen();
    expect(screen.getByText('Full health history')).toBeOnTheScreen();
    expect(screen.getByText('₹99 / month')).toBeOnTheScreen();
    expect(screen.getByText('₹799 / year')).toBeOnTheScreen();
  });

  it('says plainly that it is a demo and nothing is charged', async () => {
    await openPaywall();

    expect(screen.getByText('This is a demo. No money is charged.')).toBeOnTheScreen();
  });

  it('offers the demo trial and a way out', async () => {
    await openPaywall();

    expect(screen.getByRole('button', { name: 'Try Plus (demo — no charge)' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Not now' })).toBeOnTheScreen();
  });
});

describe('Paywall actions', () => {
  it('turns Plus on, says so, and closes back to where the user was', async () => {
    await openPaywall();

    await fireEvent.press(screen.getByRole('button', { name: 'Try Plus (demo — no charge)' }));

    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(screen.getByText('Screen underneath')).toBeOnTheScreen();
    expect(await getSetting(db, 'plus')).toBe('1');
    expect(await screen.findByText('Plus is on (demo)')).toBeOnTheScreen();
  });

  it('closes without changing the plan on "Not now"', async () => {
    await openPaywall();

    await fireEvent.press(screen.getByRole('button', { name: 'Not now' }));

    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(await getSetting(db, 'plus')).toBeNull();
    expect(screen.queryByText('Plus is on (demo)')).not.toBeOnTheScreen();
  });

  it('stays open and says so when Plus could not be saved', async () => {
    await openPaywall();
    jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));

    await fireEvent.press(screen.getByRole('button', { name: 'Try Plus (demo — no charge)' }));

    expect(await screen.findByText('Could not turn on Plus. Please try again.')).toBeOnTheScreen();
    expect(screen).toHavePathname('/paywall');
    expect(screen.queryByText('Plus is on (demo)')).not.toBeOnTheScreen();
  });

  it('goes to the Family screen when it was opened with nothing behind it', async () => {
    await renderScreens({ paywall: Paywall, '(tabs)/family': Underneath }, '/paywall');

    await fireEvent.press(await screen.findByRole('button', { name: 'Not now' }));

    await waitFor(() => expect(screen).toHavePathname('/family'));
  });
});
