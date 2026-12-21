// The result screen: the real route, real expo-router navigation and a real in-memory database. The
// chat is not under test here, so a stand-in route takes its place and the tests check where
// "Continue the chat" sent the user. Motion is covered by tests/result/resultView.test.tsx; here
// reduce motion is on so every card is simply there.

import { Text as NativeText } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import ResultRoute from '../../app/result/[checkinId]';
import { finishCheckin, getCheckin, setDoctorFeedback, startCheckin } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import { setSetting } from '../../src/db/settings';
import { addMessage } from '../../src/db/checkins';
import type { TriageSuggestion } from '../../src/domain/types';
import { emergencyResult } from '../../src/domain/careCopy';
import { member, suggestion } from '../db/fixtures';
import { closeDb, freshDb } from './currentDb';
import { renderScreens, tabRoutes } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);
// The native module behind randomUUID does not exist under Jest, so Node's stands in.
jest.mock('expo-crypto', () => ({
  randomUUID: () => (jest.requireActual('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => true,
}));
jest.mock('../../src/actions/emergency', () => ({
  callEmergency: jest.fn().mockResolvedValue(true),
  nearestEmergency: jest.fn().mockResolvedValue(true),
}));

let db: OpenDb;

const papa = member({ id: 'papa', name: 'Papa', age: 62, face: 2, relation: 'Father' });

function ChatStandIn() {
  const { memberId } = useLocalSearchParams<{ memberId?: string }>();
  return <NativeText>{`Chat stand-in for ${memberId}`}</NativeText>;
}

const routes = {
  ...tabRoutes,
  'result/[checkinId]': ResultRoute,
  'chat/[memberId]': ChatStandIn,
};

/** A check-in for Papa that has ended with this result; returns its id. */
async function finished(result: TriageSuggestion, practice = false): Promise<string> {
  const id = await startCheckin(db, 'papa', practice);
  await finishCheckin(db, id, result);
  return id;
}

async function openResult(checkinId: string) {
  return renderScreens(routes, `/result/${checkinId}`);
}

beforeEach(async () => {
  db = await freshDb();
  await saveMember(db, papa);
  // The result speaks the chat's language; these tests read it in English unless they say otherwise.
  await setSetting(db, 'language', 'English');
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Result screen: a finished check-in', () => {
  it.each([
    ['green', 'No danger sign in your answers. Keep watching.'],
    ['yellow', 'Watch closely'],
    ['red', 'Go to hospital now'],
  ] as const)('opens the %s result for Papa, with the lamp, the meter and the engine words', async (light, headline) => {
    const id = await finished(suggestion(light, { heading: 'The engine heading' }));
    await openResult(id);

    expect(await screen.findByRole('header', { name: 'Result for Papa' })).toBeOnTheScreen();
    expect(screen.getByLabelText(`Traffic light: ${light}, ${headline.toLowerCase()}`)).toBeOnTheScreen();
    expect(screen.getByLabelText(`Meter: ${headline.toLowerCase()}`)).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'The engine heading' })).toBeOnTheScreen();
    expect(screen.getByText('Fever for two days')).toBeOnTheScreen();
  });

  it('shows the real emergency result with Call 112 first', async () => {
    const id = await finished(emergencyResult('English'));
    await openResult(id);

    expect(await screen.findByRole('button', { name: 'Call 112' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Nearest emergency department' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Get urgent medical help' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'What to take along' })).toBeOnTheScreen();
  });

  it('shows nothing of the page while the check-in is still being read', async () => {
    const id = await finished(suggestion('green'));
    jest.spyOn(db, 'first').mockReturnValue(new Promise(() => undefined));
    await openResult(id);

    expect(screen.queryByRole('header', { name: 'Result for Papa' })).not.toBeOnTheScreen();
    expect(screen.queryByText("We couldn't find this check-in.")).not.toBeOnTheScreen();
    expect(screen.queryByText('Sorry, this result could not open.')).not.toBeOnTheScreen();
  });

  it('tags a practice check-in as a practice result', async () => {
    const id = await finished(suggestion('green', { practice: true }), true);
    await openResult(id);

    expect(await screen.findByText('Practice result')).toBeOnTheScreen();
  });

  it('has no practice tag on a check-in that was not practice', async () => {
    const id = await finished(suggestion('green'));
    await openResult(id);

    await screen.findByRole('header', { name: 'Result for Papa' });
    expect(screen.queryByText('Practice result')).not.toBeOnTheScreen();
    expect(screen.getByText('AI suggestion — not a medical assessment')).toBeOnTheScreen();
  });

  it('leaves a result that is a few days old exactly as it was stored', async () => {
    const id = await finished(suggestion('yellow', { reasons: ['Stored reason'], doctor: 'Stored doctor' }));
    await openResult(id);

    expect(await screen.findByText('Stored reason')).toBeOnTheScreen();
    expect(screen.getByText('Stored doctor')).toBeOnTheScreen();
  });

  it('goes to the Family screen from Back when nothing is underneath to go back to', async () => {
    const id = await finished(suggestion('green'));
    await openResult(id);

    await fireEvent.press(await screen.findByRole('button', { name: 'Back' }));

    await waitFor(() => expect(screen).toHavePathname('/family'));
  });

  it("sends Export for your doctor to this person's history", async () => {
    const id = await finished(suggestion('green'));
    await openResult(id);

    await fireEvent.press(await screen.findByRole('button', { name: 'Export for your doctor' }));

    await waitFor(() => expect(screen).toHavePathname('/history'));
    expect(screen).toHaveSearchParams({ memberId: 'papa', at: expect.stringMatching(/^\d+$/) });
  });

  it('keeps an odd id in a member id safe when sending it to history', async () => {
    await saveMember(db, member({ id: 'a b&c', name: 'Odd' }));
    const id = await startCheckin(db, 'a b&c', false);
    await finishCheckin(db, id, suggestion('green'));
    await openResult(id);

    await fireEvent.press(await screen.findByRole('button', { name: 'Export for your doctor' }));

    await waitFor(() => expect(screen).toHavePathname('/history'));
    expect(screen).toHaveSearchParams({ memberId: 'a b&c', at: expect.stringMatching(/^\d+$/) });
  });
});

describe('Result screen: when there is no result to show', () => {
  it('says plainly it cannot find a check-in that is not there, and offers Back', async () => {
    await openResult('no-such-checkin');

    expect(await screen.findByRole('header', { name: "We couldn't find this check-in." })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Call 112' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() => expect(screen).toHavePathname('/family'));
  });

  it('says a check-in that never ended is not finished, and goes back to its chat', async () => {
    const id = await startCheckin(db, 'papa', true);
    await openResult(id);

    expect(await screen.findByRole('header', { name: "This check-in isn't finished yet." })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Result for Papa' })).not.toBeOnTheScreen();
    expect(screen.queryByText('Practice result')).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Continue the chat' }));

    await waitFor(() => expect(screen).toHavePathname('/chat/papa'));
    expect(await screen.findByText('Chat stand-in for papa')).toBeOnTheScreen();
  });

  it('says a person who has gone is not found, rather than showing a result with no one on it', async () => {
    const id = await finished(suggestion('green'));
    await db.run('DELETE FROM members WHERE id = ?', ['papa']);
    await openResult(id);

    expect(await screen.findByRole('header', { name: "We couldn't find this check-in." })).toBeOnTheScreen();
  });

  it('shows a plain message and Try again when the check-in cannot be read, never the raw error', async () => {
    const id = await finished(suggestion('green'));
    jest.spyOn(db, 'first').mockRejectedValueOnce(new Error('SQLITE_IOERR: disk I/O error'));
    await openResult(id);

    expect(await screen.findByRole('header', { name: 'Sorry, this result could not open.' })).toBeOnTheScreen();
    expect(screen.queryByText(/SQLITE/)).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('header', { name: 'Result for Papa' })).toBeOnTheScreen();
    expect(screen.queryByText('Sorry, this result could not open.')).not.toBeOnTheScreen();
  });

  it('also offers Back when the result cannot be read', async () => {
    jest.spyOn(db, 'first').mockRejectedValue(new Error('locked'));
    await openResult('anything');

    await fireEvent.press(await screen.findByRole('button', { name: 'Back' }));

    await waitFor(() => expect(screen).toHavePathname('/family'));
  });
});

describe('Result screen: what the doctor said', () => {
  it('asks, saves the answer with a note, and then shows it', async () => {
    const id = await finished(suggestion('yellow'));
    await openResult(id);

    await fireEvent.press(await screen.findByRole('button', { name: 'What did the doctor say?' }));
    await fireEvent.press(screen.getByRole('button', { name: 'More serious than Sukoon said' }));
    await fireEvent.changeText(screen.getByLabelText('Anything the doctor said, in your words'), 'Sent for an X-ray');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('button', { name: 'Doctor said: More serious than Sukoon said · Change' })).toBeOnTheScreen();
    expect((await getCheckin(db, id))?.doctorFeedback).toMatchObject({ verdict: 'more', note: 'Sent for an X-ray' });
  });

  it('saves nothing on Cancel', async () => {
    const id = await finished(suggestion('green'));
    await openResult(id);

    await fireEvent.press(await screen.findByRole('button', { name: 'What did the doctor say?' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Agreed with Sukoon' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect((await getCheckin(db, id))?.doctorFeedback).toBeNull();
  });

  it('shows an answer given before, and still says Practice result on a practice check-in', async () => {
    const id = await finished(suggestion('red', { practice: true }), true);
    await setDoctorFeedback(db, id, { verdict: 'agreed', note: '' });
    await openResult(id);

    expect(await screen.findByRole('button', { name: 'Doctor said: Agreed with Sukoon · Change' })).toBeOnTheScreen();
    expect(screen.getAllByText(/Practice result/).length).toBeGreaterThan(0);
  });
});

describe('Result screen: in the language of the chat', () => {
  it('reads in Hinglish when the person wrote in Hinglish, whatever Settings says', async () => {
    const id = await startCheckin(db, 'papa', false);
    await addMessage(db, id, { role: 'user', text: 'saans nahi aa rahi' });
    await finishCheckin(db, id, emergencyResult('Hinglish'));
    await openResult(id);

    expect(await screen.findByRole('header', { name: 'Papa ka nateeja' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Traffic light: red, abhi hospital jaayein')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '112 par call karein' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Saath kya le jaayein' })).toBeOnTheScreen();
    expect(screen.queryByText('Call 112')).not.toBeOnTheScreen();
  });

  it('reads in Hindi when the chat was in Hindi', async () => {
    await setSetting(db, 'language', 'Hindi');
    const id = await finished(suggestion('green', { heading: 'घर पर आराम करें' }));
    await openResult(id);

    expect(await screen.findByRole('header', { name: 'Papa का नतीजा' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Traffic light: green, जवाबों में ख़तरे का कोई संकेत नहीं। तबीयत देखते रहें।')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'घर पर क्या करें' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'डॉक्टर ने क्या कहा?' })).toBeOnTheScreen();
  });
});
