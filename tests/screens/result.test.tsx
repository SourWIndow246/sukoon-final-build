// The result screen: the real route, real expo-router navigation and a real in-memory database. The
// chat is not under test here, so a stand-in route takes its place and the tests check where
// "Finish the chat" sent the user. Motion is covered by tests/result/resultView.test.tsx; here
// reduce motion is on so every card is simply there.

import { Text as NativeText } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { router, useLocalSearchParams } from 'expo-router';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import CareChatRoute from '../../app/chat/[memberId]';
import ResultRoute from '../../app/result/[checkinId]';
import { finishCheckin, getCheckin, setComplaint, setDoctorFeedback, startCheckin } from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import { setSetting } from '../../src/db/settings';
import { addMessage } from '../../src/db/checkins';
import type { TriageSuggestion } from '../../src/domain/types';
import { emergencyResult } from '../../src/domain/careCopy';
import { tokens } from '../../src/theme/tokens';
import { member, suggestion } from '../db/fixtures';
import { makeReportFile, resetFiles } from '../export/fakeFileSystem';
import { closeDb, freshDb } from './currentDb';
import { layoutIn, renderScreens, tabRoutes } from './harness';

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
jest.mock('expo-print', () => ({ printToFileAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => jest.requireActual('../export/fakeFileSystem').fileSystemMock);
jest.mock('../../src/actions/emergency', () => ({
  callEmergency: jest.fn().mockResolvedValue(true),
  nearestEmergency: jest.fn().mockResolvedValue(true),
}));

const printToFile = Print.printToFileAsync as jest.Mock;
const share = Sharing.shareAsync as jest.Mock;

let db: OpenDb;

const papa = member({ id: 'papa', name: 'Papa', age: 62, face: 2, relation: 'Father' });

function ChatStandIn() {
  const { memberId, checkin } = useLocalSearchParams<{ memberId?: string; checkin?: string }>();
  return <NativeText>{`Chat stand-in for ${memberId}, check-in ${checkin}`}</NativeText>;
}

const routes = {
  ...tabRoutes,
  '(tabs)/family': () => <NativeText>The Family tab</NativeText>,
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
  resetFiles();
  printToFile.mockReset().mockImplementation(async () => makeReportFile());
  share.mockReset().mockResolvedValue(undefined);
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
  ] as const)('opens the %s result for Papa, with the lantern, the headline and the engine words', async (light, headline) => {
    const id = await finished(suggestion(light, { heading: 'The engine heading' }));
    await openResult(id);

    expect(await screen.findByRole('header', { name: 'Result for Papa' })).toBeOnTheScreen();
    expect(screen.getByTestId('lantern-row')).toHaveAccessibleName(headline);
    expect(screen.getByRole('header', { name: headline })).toBeOnTheScreen();
    expect(screen.getByText('The engine heading')).toBeOnTheScreen();
    expect(screen.getByText('Fever for two days')).toBeOnTheScreen();
  });

  it('shows the real emergency result with Call 112 first', async () => {
    const id = await finished(emergencyResult('English'));
    await openResult(id);

    expect(await screen.findByRole('button', { name: 'Call 112' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Nearest emergency department' })).toBeOnTheScreen();
    expect(screen.getByText('Get urgent help now')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'What to take along' })).toBeOnTheScreen();
  });

  it('shows nothing of the page while the check-in is still being read', async () => {
    const id = await finished(suggestion('green'));
    jest.spyOn(db, 'first').mockReturnValue(new Promise(() => undefined));
    await openResult(id);

    expect(screen.queryByRole('header', { name: 'Result for Papa' })).not.toBeOnTheScreen();
    expect(screen.queryByText('This check-in is no longer on this phone.')).not.toBeOnTheScreen();
    expect(screen.queryByText('This result could not open.')).not.toBeOnTheScreen();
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

  it('shows what was wrong and when, for a result opened long after', async () => {
    const id = await startCheckin(db, 'papa', false, { newId: () => 'old', now: () => '2026-12-09T06:00:00.000Z' });
    await setComplaint(db, id, 'Chest feels tight');
    await finishCheckin(db, id, suggestion('green'), { newId: () => 'x', now: () => '2026-12-09T06:05:00.000Z' });
    await openResult(id);

    expect(await screen.findByText('“Chest feels tight”')).toBeOnTheScreen();
    expect(screen.getByTestId('result-when')).toHaveTextContent(/^9 Dec 2026 · /);
  });

  it('opens one screen less, not two, for a double tap on Back', async () => {
    const id = await finished(suggestion('green'));
    await renderScreens(routes, '/history');
    await act(async () => router.push('/chat/papa'));
    await act(async () => router.push(`/result/${id}`));
    const back = await screen.findByRole('button', { name: 'Back' });

    await fireEvent.press(back);
    await fireEvent.press(back);

    expect(screen).toHavePathname('/chat/papa');
  });
});

describe('Result screen: when there is no result to show', () => {
  it('says plainly it cannot find a check-in that is not there, and offers Back', async () => {
    await openResult('no-such-checkin');

    expect(await screen.findByRole('header', { name: 'This check-in is no longer on this phone.' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'In an emergency, call 112' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() => expect(screen).toHavePathname('/family'));
  });

  it('says a check-in that never ended is not finished, and goes back to its chat', async () => {
    const id = await startCheckin(db, 'papa', true);
    await openResult(id);

    expect(await screen.findByRole('header', { name: 'This check-in is not finished, so there is no result yet.' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Result for Papa' })).not.toBeOnTheScreen();
    expect(screen.queryByText('Practice result')).not.toBeOnTheScreen();

    // It may have ended in a red that could not be saved.
    expect(screen.getAllByRole('button')[0]).toHaveAccessibleName('Call 112');
    expect(screen.getByTestId('red-call')).toHaveStyle({ backgroundColor: tokens.color.dark.danger });
    expect(screen.getByRole('button', { name: 'Finish the chat' })).not.toHaveStyle({ backgroundColor: tokens.color.dark.primary });

    await fireEvent.press(screen.getByRole('button', { name: 'Finish the chat' }));

    await waitFor(() => expect(screen).toHavePathname('/chat/papa'));
    expect(await screen.findByText(`Chat stand-in for papa, check-in ${id}`)).toBeOnTheScreen();
  });

  it('says a person who has gone is not found, rather than showing a result with no one on it', async () => {
    const id = await finished(suggestion('green'));
    await db.run('DELETE FROM members WHERE id = ?', ['papa']);
    await openResult(id);

    expect(await screen.findByRole('header', { name: 'This check-in is no longer on this phone.' })).toBeOnTheScreen();
  });

  it('shows a plain message and Try again when the check-in cannot be read, never the raw error', async () => {
    const id = await finished(suggestion('green'));
    jest.spyOn(db, 'first').mockRejectedValueOnce(new Error('SQLITE_IOERR: disk I/O error'));
    await openResult(id);

    expect(await screen.findByRole('header', { name: 'This result could not open.' })).toBeOnTheScreen();
    expect(screen.queryByText(/SQLITE/)).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('header', { name: 'Result for Papa' })).toBeOnTheScreen();
    expect(screen.queryByText('This result could not open.')).not.toBeOnTheScreen();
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

  it('does not show an old failure when it is opened again', async () => {
    const id = await finished(suggestion('green'));
    await openResult(id);
    await fireEvent.press(await screen.findByRole('button', { name: 'What did the doctor say?' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Agreed with Sukoon' }));
    jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText("Couldn't save that. Please try again.")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    await fireEvent.press(screen.getByRole('button', { name: 'What did the doctor say?' }));

    expect(screen.getByRole('button', { name: 'Save' })).toBeOnTheScreen();
    expect(screen.queryByText("Couldn't save that. Please try again.")).not.toBeOnTheScreen();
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
    expect(screen.getByLabelText('Abhi hospital jaayein')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '112 par call karein' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Saath kya le jaayein' })).toBeOnTheScreen();
    expect(screen.queryByText('Call 112')).not.toBeOnTheScreen();
  });

  it('reads in Hindi when the chat was in Hindi', async () => {
    await setSetting(db, 'language', 'Hindi');
    const id = await finished(suggestion('green', { heading: 'घर पर आराम करें' }));
    await openResult(id);

    expect(await screen.findByRole('header', { name: 'Papa का नतीजा' })).toBeOnTheScreen();
    expect(screen.getByLabelText('जवाबों में ख़तरे का कोई संकेत नहीं। तबीयत देखते रहें।')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'घर पर क्या करें' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'डॉक्टर ने क्या कहा?' })).toBeOnTheScreen();
  });

  it('says why there is no result in the language of the app, which has no chat to go by', async () => {
    await setSetting(db, 'language', 'Hindi');
    await renderScreens({ ...routes, _layout: layoutIn('Hindi') }, '/result/no-such-checkin');

    expect(await screen.findByRole('header', { name: 'यह बातचीत अब इस फ़ोन पर नहीं है।' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'वापस' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'इमरजेंसी में 112 पर कॉल करें' })).toBeOnTheScreen();
  });
});

describe('Result screen: sharing with the doctor', () => {
  it("makes this person's PDF and opens the share sheet, and stays on the result", async () => {
    const id = await finished(suggestion('green'));
    await openResult(id);

    await fireEvent.press(await screen.findByRole('button', { name: 'Share with your doctor' }));

    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect((printToFile.mock.calls[0][0] as { html: string }).html).toContain('Papa');
    expect(share).toHaveBeenCalledWith(expect.stringMatching(/\.pdf$/), { mimeType: 'application/pdf', dialogTitle: 'Share with your doctor' });
    expect(screen).toHavePathname(`/result/${id}`);
  });

  it('says so when the PDF could not be made, and lets the person try again', async () => {
    printToFile.mockRejectedValueOnce(new Error('no print service'));
    const id = await finished(suggestion('green'));
    await openResult(id);

    await fireEvent.press(await screen.findByRole('button', { name: 'Share with your doctor' }));
    expect(await screen.findByText("Couldn't make the PDF. Please try again.")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Share with your doctor' }));
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  });
});

describe('Result screen: deleting the check-in', () => {
  it('asks for the word, deletes it with its conversation, and leaves', async () => {
    const id = await finished(suggestion('green'));
    await openResult(id);

    await fireEvent.press(await screen.findByRole('button', { name: 'Delete this check-in' }));
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'delete');
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen).toHavePathname('/family'));
    expect(await screen.findByText('Check-in deleted')).toBeOnTheScreen();
    expect(await getCheckin(db, id)).toBeNull();
  });

  it('leaves the chat it came from too, which would still show the check-in that is gone', async () => {
    const id = await finished(suggestion('green'));
    await renderScreens({ ...routes, 'chat/[memberId]': CareChatRoute }, '/history');
    await act(async () => router.push(`/chat/papa?checkin=${id}`));
    await waitFor(() => expect(screen).toHavePathname('/chat/papa'));
    await act(async () => router.push(`/result/${id}`));

    await fireEvent.press(await screen.findByRole('button', { name: 'Delete this check-in' }));
    await fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen).toHavePathname('/history'));
    expect(await screen.findByText('No check-ins yet.')).toBeOnTheScreen();
  });

  it('goes back to History when it was opened from there', async () => {
    const id = await finished(suggestion('green'));
    await renderScreens(routes, '/history');
    await fireEvent.press((await screen.findAllByTestId('history-row'))[0]);
    await waitFor(() => expect(screen).toHavePathname(`/result/${id}`));

    await fireEvent.press(await screen.findByRole('button', { name: 'Delete this check-in' }));
    await fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen).toHavePathname('/history'));
  });

  it('stays, and says why, when it could not be deleted', async () => {
    const id = await finished(suggestion('green'));
    await openResult(id);
    await fireEvent.press(await screen.findByRole('button', { name: 'Delete this check-in' }));
    await fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
    jest.spyOn(db, 'tx').mockRejectedValue(new Error('disk full'));

    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Not deleted. Please try again.')).toBeOnTheScreen();
    expect(await getCheckin(db, id)).not.toBeNull();
  });
});
