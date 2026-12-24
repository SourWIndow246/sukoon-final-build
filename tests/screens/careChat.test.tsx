// The care chat screen: the real screen, the real practice engine, real expo-router navigation and a
// real in-memory database. The result screen belongs to a later step, so a stand-in route takes
// its place and the tests check where "See the full result" sent the user.

import { AccessibilityInfo, AppState, Linking, ScrollView, StyleSheet, Text as NativeText } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Speech from 'expo-speech';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';

import CareChatRoute from '../../app/chat/[memberId]';
import { sendCareChat } from '../../src/ai/careChatClient';
import { getSupabase, readCachedUserId } from '../../src/auth/supabase';
import {
  addMessage,
  deleteIfNothingSaid,
  getCheckin,
  listCheckins,
  messagesFor,
  setComplaint,
  startCheckin,
  unfinishedFor,
} from '../../src/db/checkins';
import type { OpenDb } from '../../src/db/Db';
import { saveMember } from '../../src/db/members';
import { getSetting, setSetting } from '../../src/db/settings';
import { ANSWER_GUARD_MS } from '../../src/chat/useCareChat';
import { questionBanks } from '../../src/domain/questions';
import { PracticeEngine } from '../../src/engine/PracticeEngine';
import { tokens } from '../../src/theme/tokens';

import { member } from '../db/fixtures';
import { keyboard, onAndroid } from '../ui/keyboardEvents';
import { recognition, resetRecognition } from '../voice/fakeRecognition';
import { closeDb, freshDb } from './currentDb';
import { layoutIn, renderScreens, tabRoutes } from './harness';

jest.mock('../../src/db/DbProvider', () => jest.requireActual('./currentDb').dbProviderMock);
// The smart chat is reached only through these two: no test touches the network.
jest.mock('../../src/ai/careChatClient', () => ({ sendCareChat: jest.fn() }));
jest.mock('../../src/auth/supabase', () => ({ getSupabase: jest.fn(), readCachedUserId: jest.fn() }));
const mockSend = jest.mocked(sendCareChat);
const mockSupabase = jest.mocked(getSupabase);
const mockUser = jest.mocked(readCachedUserId);
// The native module behind randomUUID does not exist under Jest, so Node's stands in.
jest.mock('expo-crypto', () => ({
  randomUUID: () => (jest.requireActual('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

// Counts each time a set of answer buttons is put on the screen, not each time it is drawn.
const mockButtonSets: string[] = [];
jest.mock('../../src/chat/AnswerButtons', () => {
  const { useEffect } = jest.requireActual('react') as typeof import('react');
  const actual = jest.requireActual('../../src/chat/AnswerButtons') as typeof import('../../src/chat/AnswerButtons');
  return {
    AnswerButtons: (props: import('react').ComponentProps<typeof actual.AnswerButtons>) => {
      useEffect(() => {
        mockButtonSets.push(props.options.join('|'));
      }, []);
      return actual.AnswerButtons(props);
    },
  };
});

let db: OpenDb;

const papa = member({ id: 'papa', name: 'Papa', age: 62, face: 2, relation: 'Father' });
const dadi = member({ id: 'dadi', name: 'Dadi', age: 84, face: 7, relation: 'Grandmother' });

const english = questionBanks.English;
const OPENING = "Let's talk. What is troubling Papa today?";
const STILL_LISTENING = 'Still listening…';
/** What a screen reader hears for the lanterns before the first answer. */
const DARK = 'Still listening…. 0 of 8 questions answered';
const WAITING_SUB = 'The light turns on once Sukoon is sure';

function ResultStandIn() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <NativeText>{`Result stand-in for ${id}`}</NativeText>;
}
function EditorStandIn() {
  return <NativeText>Editor stand-in</NativeText>;
}

const routes = {
  ...tabRoutes,
  'chat/[memberId]': CareChatRoute,
  'result/[id]': ResultStandIn,
  'member/edit': EditorStandIn,
};

async function openChat(memberId = 'papa', language: string | null = 'English') {
  if (language !== null) await setSetting(db, 'language', language);
  const view = await renderScreens(routes, `/chat/${memberId}`);
  return view;
}

/** Open the chat and wait for the opening line. */
async function openPapa(language: string | null = 'English') {
  const view = await openChat('papa', language);
  await screen.findByText(OPENING);
  return view;
}

/** Type words into the composer and press Send. */
async function say(text: string) {
  await fireEvent.changeText(screen.getByTestId('composer-input'), text);
  await fireEvent.press(screen.getByRole('button', { name: /^(Send|भेजें|Bhejein)$/ }));
}

/** The button, once a tap on it counts: new answer buttons ignore one for a moment (ANSWER_GUARD_MS). */
async function lateEnough(label: string) {
  // A screen reader hears a comma where the words show a dot.
  const button = await screen.findByRole('button', { name: label.replace(' · ', ', ') });
  // The router's test library runs every screen on a pretend clock, which only moves when told to.
  await act(async () => {
    jest.advanceTimersByTime(ANSWER_GUARD_MS);
  });
  return button;
}
async function tap(label: string) {
  const button = await lateEnough(label);
  await fireEvent.press(button);
}

const questionText = (index: number) => english[index].message;

/** Answer all eight questions mildly, which ends green. The complaint comes first. */
async function runToGreen() {
  await say('a mild cold');
  await screen.findByText(questionText(0));
  await tap('None of these');
  await screen.findByText(questionText(1));
  await say('two days ago');
  await screen.findByText(questionText(2));
  await say('in the throat');
  await screen.findByText(questionText(3));
  await tap('Mild · usual activities okay');
  await screen.findByText(questionText(4));
  await tap('Improving');
  await screen.findByText(questionText(5));
  await tap('No other symptoms');
  await screen.findByText(questionText(6));
  await tap('All as usual');
  await screen.findByText(questionText(7));
  await tap('Nothing like that');
  await screen.findByRole('button', { name: 'See the full result' });
}

/**
 * Two presses in the same moment, before the screen has drawn again, as a shaky double tap would be.
 * It uses the accessibility click a screen reader sends, which reaches the button's own handler.
 */
async function doublePress(label: string) {
  const button = await lateEnough(label);
  const click = button.props.onClick as (event: unknown) => void;
  const event = { currentTarget: button, target: button, nativeEvent: {} };
  await act(async () => {
    click(event);
    click(event);
  });
}

/** Every check-in, also one nobody has said anything in yet, which listCheckins leaves out. */
async function allCheckins() {
  const rows = await db.all<{ id: string }>('SELECT id FROM checkins ORDER BY started_at, rowid');
  return Promise.all(rows.map(async ({ id }) => (await getCheckin(db, id)) as NonNullable<Awaited<ReturnType<typeof getCheckin>>>));
}

const userBubbles = () => screen.queryAllByLabelText(/^You: /);

beforeEach(async () => {
  mockButtonSets.length = 0;
  // Nobody is signed in unless a test says so, which is also how the practice tests above run.
  mockSend.mockReset();
  mockSupabase.mockReset().mockReturnValue(null);
  mockUser.mockReset().mockResolvedValue(null);
  db = await freshDb();
  await saveMember(db, papa);
  await saveMember(db, dadi);
});

afterEach(async () => {
  jest.restoreAllMocks();
  await closeDb();
});

describe('Care chat: opening', () => {
  it('opens on a calm opening line, with the light box dark and still listening', async () => {
    await openPapa();

    expect(screen.getByText(OPENING)).toBeOnTheScreen();
    expect(screen.getByLabelText(DARK)).toBeOnTheScreen();
    expect(screen.getByText(STILL_LISTENING)).toBeOnTheScreen();
    expect(screen.getByText(WAITING_SUB)).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^lamp-(green|yellow|red)$/, { includeHiddenElements: true })).toHaveLength(3);
    expect(screen.queryAllByTestId(/^lamp-.*-on$/, { includeHiddenElements: true })).toHaveLength(0);
  });

  it('always shows the practice banner, and no disclaimer under the composer', async () => {
    await openPapa();

    expect(screen.getByText('Practice conversation — not a medical assessment')).toBeOnTheScreen();
    expect(screen.queryByText(/Sukoon is not a medical device/)).not.toBeOnTheScreen();
  });

  it('has a speaker switch at the top, off at first, that reads aloud once turned on and is remembered', async () => {
    await openPapa();
    const toggle = screen.getByRole('switch', { name: 'Read messages aloud' });
    expect(toggle).not.toBeChecked();
    expect(Speech.speak).not.toHaveBeenCalled();

    await fireEvent.press(toggle);

    await waitFor(() => expect(screen.getByRole('switch', { name: 'Read messages aloud' })).toBeChecked());
    await waitFor(() => expect(Speech.speak).toHaveBeenCalledWith(OPENING, expect.anything()));
    expect(await getSetting(db, 'readAloud')).toBe('on');

    await fireEvent.press(screen.getByRole('switch', { name: 'Read messages aloud' }));

    await waitFor(() => expect(screen.getByRole('switch', { name: 'Read messages aloud' })).not.toBeChecked());
    expect(Speech.stop).toHaveBeenCalled();
    expect(await getSetting(db, 'readAloud')).toBe('off');
  });

  it('opens with the speaker on when it was left on', async () => {
    await setSetting(db, 'readAloud', 'on');
    await openPapa();
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Read messages aloud' })).toBeChecked());
  });

  it('says who the chat is about, with a Back button that has a word on it', async () => {
    await openPapa();

    expect(screen.getByRole('header', { name: 'Papa' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
  });

  it('has a big text field and a Send button with its own word on it', async () => {
    await openPapa();

    expect(screen.getByPlaceholderText('Tell us in your own words…')).toBeOnTheScreen();
    const send = screen.getByRole('button', { name: 'Send' });
    expect(within(send).getByText('Send')).toBeOnTheScreen();
    const input = StyleSheet.flatten(screen.getByTestId('composer-input').props.style);
    expect(input.minHeight).toBeGreaterThanOrEqual(tokens.touch);
  });

  it('saves the opening line as the first message of a new practice check-in', async () => {
    await openPapa();

    const [checkin] = await allCheckins();
    expect(checkin).toMatchObject({ memberId: 'papa', practice: true, endedAt: null });
    expect((await messagesFor(db, checkin.id)).map((m) => [m.role, m.text])).toEqual([['assistant', OPENING]]);
  });

  it("speaks the app's language when none was saved for the account", async () => {
    await renderScreens({ ...routes, _layout: layoutIn('Hinglish') }, '/chat/papa');

    await screen.findByText('Aaiye baat karein. Papa ko aaj kya takleef hai?');
    expect(screen.getByPlaceholderText('Apne shabdon mein batayein…')).toBeOnTheScreen();
    expect(screen.getByText('Sun rahe hain…')).toBeOnTheScreen();
    expect(screen.getByText('Jab Sukoon ko yakeen hoga, tab batti jalegi')).toBeOnTheScreen();
    // The English notice never goes away; the Hinglish one sits beneath it.
    expect(screen.getByText('Practice conversation — not a medical assessment')).toBeOnTheScreen();
    expect(screen.getByText('Yeh practice baatcheet hai — doctor jaisi jaanch nahi')).toBeOnTheScreen();
  });

  it('follows the language the person writes in', async () => {
    await openPapa('English');
    expect(screen.queryByText('Yeh practice baatcheet hai — doctor jaisi jaanch nahi')).not.toBeOnTheScreen();

    await say('mujhe pet mein dard hai');

    await screen.findByText(questionBanks.Hinglish[0].message);
    expect(screen.getByPlaceholderText('Apne shabdon mein batayein…')).toBeOnTheScreen();
    expect(screen.getByText('Sun rahe hain…')).toBeOnTheScreen();
    expect(screen.getByText('Yeh practice baatcheet hai — doctor jaisi jaanch nahi')).toBeOnTheScreen();
  });

  it('shows the Hindi notice when the person writes in Devanagari', async () => {
    await openPapa('English');

    await say('मुझे पेट में दर्द है');

    await screen.findByText('यह अभ्यास बातचीत है — डॉक्टर जैसी जाँच नहीं');
    expect(screen.getByText('सुन रहे हैं…')).toBeOnTheScreen();
  });
});

describe('Care chat: the conversation', () => {
  it('shows the complaint on the right, then the first question and its big answer buttons on the left', async () => {
    await openPapa();

    await say('stomach ache since morning');

    await screen.findByText(questionText(0));
    const mine = screen.getByLabelText('You: stomach ache since morning');
    expect(StyleSheet.flatten(mine.props.style).alignSelf).toBe('flex-end');
    const theirs = screen.getByLabelText(`Sukoon: ${questionText(0)}`);
    expect(StyleSheet.flatten(theirs.props.style).alignSelf).toBe('flex-start');

    for (const option of english[0].options) {
      expect(screen.getByRole('button', { name: option.replace(' · ', ', ') })).toBeOnTheScreen();
    }
    // The text box is cleared once the words are sent.
    expect(screen.getByTestId('composer-input').props.value).toBe('');
  });

  it('makes the answer buttons at least 48 dp tall and as wide as the screen', async () => {
    await openPapa();
    await say('stomach ache');
    await screen.findByText(questionText(0));

    const buttons = within(screen.getByTestId('answer-buttons')).getAllByRole('button');
    expect(buttons).toHaveLength(3);
    for (const button of buttons) {
      const style = StyleSheet.flatten(button.props.style);
      expect(style.minHeight).toBeGreaterThanOrEqual(tokens.touch);
      expect(style.alignSelf).toBeUndefined();
    }
  });

  it('sends an answer button\'s own words when it is tapped, and moves on', async () => {
    await openPapa();
    await say('stomach ache');
    await screen.findByText(questionText(0));

    await tap('None of these');

    await screen.findByText(questionText(1));
    expect(screen.getByLabelText('You: None of these')).toBeOnTheScreen();
    // The buttons for the answered question are gone; this question is typed.
    expect(screen.queryByTestId('answer-buttons')).not.toBeOnTheScreen();
  });

  it('fills one segment of the progress line per answered question', async () => {
    await openPapa();
    expect(screen.getByText('0 of 8 questions answered')).toBeOnTheScreen();

    await say('stomach ache');
    await screen.findByText(questionText(0));
    // The complaint is not a question.
    expect(screen.getByText('0 of 8 questions answered')).toBeOnTheScreen();

    await tap('None of these');
    await screen.findByText(questionText(1));
    expect(screen.getByText('1 of 8 questions answered')).toBeOnTheScreen();
  });

  it('saves every message and the complaint as it goes', async () => {
    await openPapa();
    await say('stomach ache');
    await screen.findByText(questionText(0));
    await tap('None of these');
    await screen.findByText(questionText(1));

    const [checkin] = await listCheckins(db);
    expect(checkin.complaint).toBe('stomach ache');
    expect((await messagesFor(db, checkin.id)).map((m) => [m.role, m.text])).toEqual([
      ['assistant', OPENING],
      ['user', 'stomach ache'],
      ['assistant', questionText(0)],
      ['user', 'None of these'],
      ['assistant', questionText(1)],
    ]);
  });

  it('sends a double tap on an answer once', async () => {
    await openPapa();
    await say('stomach ache');
    await screen.findByText(questionText(0));

    // The second press must find the first already under way.
    await doublePress('None of these');
    await screen.findByText(questionText(1));

    expect(screen.queryAllByLabelText('You: None of these')).toHaveLength(1);
    const [checkin] = await listCheckins(db);
    const said = (await messagesFor(db, checkin.id)).filter((m) => m.role === 'user').map((m) => m.text);
    expect(said).toEqual(['stomach ache', 'None of these']);
    expect(screen.getByText('1 of 8 questions answered')).toBeOnTheScreen();
  });

  it('sends a double tap on Send once', async () => {
    await openPapa();
    await fireEvent.changeText(screen.getByTestId('composer-input'), 'stomach ache');

    await doublePress('Send');
    await screen.findByText(questionText(0));

    expect(userBubbles()).toHaveLength(1);
    expect(screen.getByTestId('composer-input').props.value).toBe('');
  });

  it('ignores Send while the box is empty', async () => {
    await openPapa();

    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));

    expect(userBubbles()).toHaveLength(0);
    expect((await allCheckins()).length).toBe(1);
  });

  it('keeps the newest bubble in view', async () => {
    const scrollToEnd = (ScrollView as unknown as { prototype: { scrollToEnd: jest.Mock } }).prototype.scrollToEnd;
    await openPapa();
    scrollToEnd.mockClear();

    await fireEvent(screen.getByTestId('chat-thread'), 'contentSizeChange', 320, 900);

    expect(scrollToEnd).toHaveBeenCalled();
  });

  it('keeps the newest bubble in view when the keyboard leaves the thread less room', async () => {
    const scrollToEnd = (ScrollView as unknown as { prototype: { scrollToEnd: jest.Mock } }).prototype.scrollToEnd;
    await openPapa();
    scrollToEnd.mockClear();

    await fireEvent(screen.getByTestId('chat-thread'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 240 } },
    });

    expect(scrollToEnd).toHaveBeenCalled();
  });
});

describe('Care chat: the answer buttons come in once for each question', () => {
  const optionsOf = (index: number) => english[index].options.join('|');

  it('does not rebuild them when an answer is tapped, and builds each question\'s once', async () => {
    await openPapa();

    await runToGreen();

    // Questions 1, 4, 5, 6, 7 and 8 have buttons; the others are typed.
    expect(mockButtonSets).toEqual([0, 3, 4, 5, 6, 7].map(optionsOf));
  });

  it('takes the buttons away the moment an answer is sent, until the next question is in', async () => {
    await openPapa();
    await say('a mild cold');
    await screen.findByText(questionText(0));
    await tap('None of these');
    await screen.findByText(questionText(1));
    await say('two days ago');
    await screen.findByText(questionText(2));
    await say('in the throat');
    await screen.findByText(questionText(3));
    expect(screen.getByTestId('answer-buttons')).toBeOnTheScreen();

    const reply = PracticeEngine.prototype.reply;
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    jest.spyOn(PracticeEngine.prototype, 'reply').mockImplementationOnce(async function (this: PracticeEngine, text) {
      await gate;
      return reply.call(this, text);
    });
    await tap('Mild · usual activities okay');

    // The answer is on the screen and Sukoon has not replied yet: nothing left to tap.
    expect(await screen.findByLabelText('You: Mild · usual activities okay')).toBeOnTheScreen();
    expect(screen.queryByTestId('answer-buttons')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Improving' })).not.toBeOnTheScreen();

    await act(async () => {
      release();
    });
    await screen.findByText(questionText(4));
    expect(screen.getByRole('button', { name: 'Improving' })).toBeOnTheScreen();
  });
});

describe('Care chat: reading new messages out to a screen reader', () => {
  let announce: jest.SpyInstance;

  beforeEach(() => {
    announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    // React Native's own mock is already a jest.fn, which spyOn hands back with the calls of earlier tests.
    announce.mockClear();
  });

  const announced = () => announce.mock.calls.map((call) => call[0]);

  it('reads out the opening line, and then each new question as it arrives', async () => {
    await openPapa();
    expect(announced()).toEqual([OPENING]);

    await say('stomach ache');
    await screen.findByText(questionText(0));
    await tap('None of these');
    await screen.findByText(questionText(1));

    expect(announced()).toEqual([OPENING, questionText(0), questionText(1)]);
  });

  it('reads out the closing line when the chat ends', async () => {
    await openPapa();
    await say('he cannot breathe');
    await screen.findByRole('button', { name: 'See the full result' });

    const closing = announced()[announced().length - 1];
    expect(closing).toBe('This may be urgent. Please read what to do right now.');
  });

  it('does not read the stored conversation out again when the person continues', async () => {
    const first = await openPapa();
    await say('stomach ache');
    await screen.findByText(questionText(0));
    await tap('None of these');
    await screen.findByText(questionText(1));
    await first.unmount();
    announce.mockClear();

    await openChat('papa');
    await tap('Continue');
    await screen.findByText(questionText(1));

    expect(announce).not.toHaveBeenCalled();

    await say('since yesterday');
    await screen.findByText(questionText(2));
    expect(announced()).toEqual([questionText(2)]);
  });
});

describe('Care chat: emergency words', () => {
  it('lights red at once, with no questions, for an emergency in the first words', async () => {
    await openPapa();

    await say('he cannot breathe');

    await screen.findByRole('button', { name: 'See the full result' });
    expect(screen.getByLabelText('Urgent. Go to hospital now. Practice result')).toBeOnTheScreen();
    expect(screen.queryByTestId('answer-buttons')).not.toBeOnTheScreen();
    expect(screen.queryByText(questionText(0))).not.toBeOnTheScreen();
    const [checkin] = await listCheckins(db);
    expect(checkin).toMatchObject({ light: 'red', complaint: 'he cannot breathe' });
  });
});

describe('Care chat: in Hinglish', () => {
  it('lights red in the language the person writes in', async () => {
    await openChat('papa', 'Hinglish');
    await screen.findByText('Aaiye baat karein. Papa ko aaj kya takleef hai?');

    await say('saans nahi aa rahi');

    // The finished card speaks the chat's language too, its buttons included.
    await screen.findByRole('button', { name: 'Poora nateeja dekhein' });
    expect(screen.getByRole('button', { name: 'Nayi baatcheet shuru karein' })).toBeOnTheScreen();
    expect(screen.getByText('Abhi hospital jayein')).toBeOnTheScreen();
    expect(screen.getByLabelText('Turant madad ki zaroorat. Abhi hospital jayein. Practice result')).toBeOnTheScreen();
    expect(within(screen.getByTestId('finished-card')).getByText('Turant madad ki zaroorat')).toBeOnTheScreen();
  });
});

describe('Care chat: finishing', () => {
  it('lights green, closes the composer and shows the summary', async () => {
    await openPapa();
    await runToGreen();

    expect(screen.getByLabelText(/^Care at home\. No danger sign in your answers\./)).toBeOnTheScreen();
    expect(screen.getByText('No danger sign in your answers. Keep watching.')).toBeOnTheScreen();
    expect(screen.getByText('Practice result')).toBeOnTheScreen();
    expect(screen.queryByTestId('composer-input')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Send' })).not.toBeOnTheScreen();

    const card = screen.getByTestId('finished-card');
    // The light's name and the engine's heading say the same thing on green.
    expect(within(card).getAllByText('Care at home').length).toBeGreaterThan(0);
    expect(within(card).getByRole('button', { name: 'See the full result' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Start a new check-in' })).toBeOnTheScreen();
    // The notice stays.
    expect(screen.getByText('Practice conversation — not a medical assessment')).toBeOnTheScreen();
  });

  it('stores the finished check-in once, with its complaint and a practice result', async () => {
    await openPapa();
    await runToGreen();

    const checkins = await listCheckins(db);
    expect(checkins).toHaveLength(1);
    expect(checkins[0]).toMatchObject({
      light: 'green',
      complaint: 'a mild cold',
      practice: true,
      triageSuggestion: { light: 'green', practice: true },
    });
    expect(checkins[0].endedAt).not.toBeNull();
    expect(await unfinishedFor(db, 'papa')).toBeNull();
  });

  it('opens the full result for this check-in', async () => {
    await openPapa();
    await runToGreen();
    const [checkin] = await listCheckins(db);

    await fireEvent.press(screen.getByRole('button', { name: 'See the full result' }));

    await waitFor(() => expect(screen).toHavePathname(`/result/${checkin.id}`));
    expect(await screen.findByText(`Result stand-in for ${checkin.id}`)).toBeOnTheScreen();
  });

  it('starts over with a clean chat, a dark light box and a new check-in', async () => {
    await openPapa();
    await runToGreen();
    const [finished] = await listCheckins(db);

    await fireEvent.press(screen.getByRole('button', { name: 'Start a new check-in' }));

    // The opening now recalls the check-in that was just finished.
    await screen.findByText(/you told me about Papa: "a mild cold"/);
    expect(screen.getByLabelText(DARK)).toBeOnTheScreen();
    expect(screen.getByTestId('composer-input')).toBeOnTheScreen();
    expect(userBubbles()).toHaveLength(0);
    expect(screen.queryByTestId('finished-card')).not.toBeOnTheScreen();
    expect(screen.getByText('0 of 8 questions answered')).toBeOnTheScreen();

    const checkins = await allCheckins();
    expect(checkins).toHaveLength(2);
    expect(checkins.find((c) => c.id === finished.id)?.light).toBe('green');
    expect(checkins.find((c) => c.id !== finished.id)).toMatchObject({ endedAt: null, practice: true });

    // And the new chat works.
    await say('a headache');
    await screen.findByText(questionText(0));
  });

  it('does not start two check-ins from a double tap on "Start a new check-in"', async () => {
    await openPapa();
    await runToGreen();

    await doublePress('Start a new check-in');
    await screen.findByText(/you told me/);

    expect(await allCheckins()).toHaveLength(2);
  });
});

describe('Care chat: coming back to an unfinished check-in', () => {
  it('asks to continue, and carries on from the same answers with the same next question', async () => {
    const first = await openPapa();
    await say('stomach ache');
    await screen.findByText(questionText(0));
    await tap('None of these');
    await screen.findByText(questionText(1));
    await say('since yesterday');
    await screen.findByText(questionText(2));
    const [checkin] = await listCheckins(db);
    const stored = await messagesFor(db, checkin.id);

    // The app is closed part-way through, then opened again.
    await first.unmount();
    await openChat('papa');
    expect(await screen.findByText('Carry on from last time?')).toBeOnTheScreen();
    expect(screen.getByText('“stomach ache”')).toBeOnTheScreen();
    expect(screen.queryByTestId('composer-input')).not.toBeOnTheScreen();
    await tap('Continue');

    // The same three answers, and the question that was waiting.
    await screen.findByText(questionText(2));
    expect(userBubbles().map((b) => b.props.accessibilityLabel)).toEqual([
      'You: stomach ache',
      'You: None of these',
      'You: since yesterday',
    ]);
    expect(screen.getByText('2 of 8 questions answered')).toBeOnTheScreen();
    expect(screen.queryByText('Carry on from last time?')).not.toBeOnTheScreen();
    // Nothing was saved a second time, and it is still the one check-in.
    expect(await listCheckins(db)).toHaveLength(1);
    expect(await messagesFor(db, checkin.id)).toHaveLength(stored.length);

    // And it carries on from there.
    await say('in the throat');
    await screen.findByText(questionText(3));
    expect(await messagesFor(db, checkin.id)).toHaveLength(stored.length + 2);
  });

  it('brings back the answer buttons of the question that was waiting', async () => {
    const first = await openPapa();
    await say('stomach ache');
    await screen.findByText(questionText(0));
    await tap('None of these');
    await screen.findByText(questionText(1));
    await say('since yesterday');
    await screen.findByText(questionText(2));
    await say('in the throat');
    await screen.findByText(questionText(3));

    await first.unmount();
    await openChat('papa');
    await tap('Continue');

    await screen.findByText(questionText(3));
    for (const option of english[3].options) {
      expect(screen.getByRole('button', { name: option.replace(' · ', ', ') })).toBeOnTheScreen();
    }
  });

  it('starts a new check-in and leaves the old one unfinished when asked to start fresh', async () => {
    const first = await openPapa();
    await say('stomach ache');
    await screen.findByText(questionText(0));
    const [old] = await listCheckins(db);
    await first.unmount();

    await openChat('papa');
    await tap('Start again');

    await screen.findByText(OPENING);
    expect(userBubbles()).toHaveLength(0);
    expect(screen.queryByText(questionText(0))).not.toBeOnTheScreen();
    const checkins = await allCheckins();
    expect(checkins).toHaveLength(2);
    expect(await getCheckin(db, old.id)).toMatchObject({ endedAt: null, light: null });
    expect((await messagesFor(db, old.id)).map((m) => m.role)).toEqual(['assistant', 'user', 'assistant']);
  });

  it('does not ask when the check-in left behind has nothing said in it', async () => {
    const first = await openPapa();
    await first.unmount();

    await openChat('papa');

    await screen.findByText(OPENING);
    expect(screen.queryByText('Carry on from last time?')).not.toBeOnTheScreen();
    expect(await allCheckins()).toHaveLength(1);
  });

  it('replaces a smart check-in that has nothing said in it, rather than offering it', async () => {
    await startCheckin(db, 'papa', false);
    await openChat('papa');

    await screen.findByText(OPENING);
    expect(screen.queryByText('Carry on from last time?')).not.toBeOnTheScreen();
  });

  it('does not offer a check-in that belongs to someone else', async () => {
    const id = await startCheckin(db, 'dadi', true);
    await addMessage(db, id, { role: 'user', text: 'hello' });

    await openPapa();

    expect(screen.queryByText('Carry on from last time?')).not.toBeOnTheScreen();
  });

  it('does not offer the finished check-in again', async () => {
    const first = await openPapa();
    await runToGreen();
    await first.unmount();

    await openChat('papa');

    await screen.findByText(/you told me about Papa: "a mild cold"/);
    expect(screen.queryByText('Carry on from last time?')).not.toBeOnTheScreen();
  });
});

describe('Care chat: when something goes wrong', () => {
  it('says plainly that the person cannot be found, and goes back', async () => {
    await openChat('nobody');

    expect(await screen.findByText("We couldn't find this person.")).toBeOnTheScreen();
    expect(screen.queryByTestId('composer-input')).not.toBeOnTheScreen();
    expect(await allCheckins()).toEqual([]);

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    // A link straight to the chat has nothing underneath, so Back goes to the Family screen.
    await waitFor(() => expect(screen).toHavePathname('/family'));
  });

  it('keeps the typed words and says so when they cannot be saved', async () => {
    await openPapa();
    const real = db.run.bind(db);
    jest.spyOn(db, 'run').mockImplementation(async (sql, args) => {
      if (/INSERT INTO messages/.test(sql)) throw new Error('SQLITE_FULL: database or disk is full');
      return real(sql, args);
    });

    await say('stomach ache');

    expect(await screen.findByText("That was not saved. Please send it again.")).toBeOnTheScreen();
    expect(screen.queryByText(/SQLITE/)).not.toBeOnTheScreen();
    expect(screen.getByTestId('composer-input').props.value).toBe('stomach ache');
    expect(userBubbles()).toHaveLength(0);

    // Saving works again: the same words go through.
    jest.restoreAllMocks();
    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    await screen.findByText(questionText(0));
    expect(screen.queryByText("That was not saved. Please send it again.")).not.toBeOnTheScreen();
    expect(screen.getByLabelText('You: stomach ache')).toBeOnTheScreen();
  });

  it('keeps a tapped answer\'s buttons when it cannot be saved', async () => {
    await openPapa();
    await say('stomach ache');
    await screen.findByText(questionText(0));
    const real = db.run.bind(db);
    jest.spyOn(db, 'run').mockImplementation(async (sql, args) => {
      if (/INSERT INTO messages/.test(sql)) throw new Error('disk full');
      return real(sql, args);
    });

    await tap('None of these');

    expect(await screen.findByText("That was not saved. Please send it again.")).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'None of these' })).toBeOnTheScreen();
    expect(screen.queryAllByLabelText('You: None of these')).toHaveLength(0);
  });

  it('shows a plain message and Try again when the engine fails, never the raw error', async () => {
    await openPapa();
    jest.spyOn(PracticeEngine.prototype, 'reply').mockRejectedValueOnce(new Error('engine exploded: code 0x80'));

    await say('stomach ache');

    expect(await screen.findByText("Sukoon couldn't reply. Please try again.")).toBeOnTheScreen();
    expect(screen.queryByText(/exploded/)).not.toBeOnTheScreen();
    // What was said stays; only the reply is missing.
    expect(screen.getByLabelText('You: stomach ache')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    await screen.findByText(questionText(0));
    expect(screen.queryByText("Sukoon couldn't reply. Please try again.")).not.toBeOnTheScreen();
    expect(screen.queryAllByLabelText('You: stomach ache')).toHaveLength(1);
  });

  it('shows a plain message and Try again when the chat cannot open, never the raw error', async () => {
    jest.spyOn(PracticeEngine.prototype, 'start').mockRejectedValueOnce(new Error('engine exploded: code 0x80'));
    await openChat('papa');

    expect(await screen.findByText('The chat could not open. Please try again.')).toBeOnTheScreen();
    expect(screen.queryByText(/exploded/)).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText(OPENING)).toBeOnTheScreen();
  });
});

describe('Care chat: navigation', () => {
  it('is opened from the Care chat tab and goes back to it', async () => {
    await renderScreens(routes, '/chat');
    await fireEvent.press(await screen.findByRole('button', { name: /^Papa/ }));

    await screen.findByText(/What is troubling Papa today\?|Papa ko aaj kya takleef hai\?/);
    expect(screen).toHavePathname('/chat/papa');
    // It sits over the tabs, so there is no tab bar.
    expect(screen.queryByRole('tab', { name: 'Home' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    await waitFor(() => expect(screen).toHavePathname('/chat'));
    expect(await screen.findByRole('header', { name: 'Who is unwell?' })).toBeOnTheScreen();
  });
});

// Under Android edge-to-edge the window does not shrink for the keyboard. The chat used an always-on
// "padding" keyboard view, which could keep its padding after the keyboard was put away with Back
// (final review I1). It now follows the reference app: "height" only while the keyboard is open.
describe('Care chat: the keyboard', () => {
  onAndroid();

  const aware = () => screen.getByTestId('chat-keyboard-avoider');
  const style = () => StyleSheet.flatten(aware().props.style);

  it('keeps the composer above the keyboard, and lets go of the space once the keyboard closes', async () => {
    await openPapa();
    await keyboard.layout(aware(), 800);

    await keyboard.show(300, 800);

    expect(style().height).toBe(500);
    expect(within(aware()).getByTestId('composer-input')).toBeOnTheScreen();
    expect(within(aware()).getByRole('button', { name: 'Send' })).toBeOnTheScreen();

    await keyboard.hide();

    expect(style().height).toBeUndefined();
    expect(style().paddingBottom).toBeUndefined();
  });
});

// Final review I3: on a red result nobody should need another tap to reach the dialler.
describe('Care chat: emergency buttons in the chat', () => {
  /** Everything inside `testID`, as text, to see what stands before what. */
  const order = (...marks: string[]) => {
    const tree = JSON.stringify(screen.toJSON());
    return marks.map((mark) => tree.indexOf(mark));
  };

  it('keeps Call 112 at the foot of the screen, outside the thread, where the composer was', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await openPapa();
    await say('he cannot breathe');

    const call = within(await screen.findByTestId('emergency-bar')).getByRole('button', { name: 'Call 112' });
    expect(within(screen.getByTestId('chat-thread')).queryByRole('button', { name: 'Call 112' })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Call 112' })).toHaveLength(1);
    expect(screen.queryByTestId('composer-input')).toBeNull();
    // And over the keyboard, should it still be open.
    expect(within(screen.getByTestId('chat-keyboard-avoider')).getByTestId('emergency-bar')).toBeOnTheScreen();

    await fireEvent.press(call);
    expect(open).toHaveBeenCalledWith('tel:112');
  });

  it('offers the nearest emergency department in the finished card, above "See the full result"', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await openPapa();
    await say('he cannot breathe');

    const nearest = within(await screen.findByTestId('finished-card')).getByRole('button', { name: 'Nearest emergency department' });
    const [first, second] = order('"testID":"red-nearest"', 'See the full result');
    expect(first).toBeGreaterThan(-1);
    expect(first).toBeLessThan(second);

    await fireEvent.press(nearest);
    expect(open).toHaveBeenCalledWith(expect.stringMatching(/^geo:/));
  });

  it('leaves what to do by hand on the screen when the dialler does not open', async () => {
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no dialler'));
    await openPapa();
    await say('he cannot breathe');

    await fireEvent.press(await screen.findByRole('button', { name: 'Call 112' }));
    await screen.findByText('Please dial 112 on your phone.');
    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });

    expect(within(screen.getByTestId('emergency-bar')).getByText('Please dial 112 on your phone.')).toBeOnTheScreen();
  });

  it('has no leaves on a red page', async () => {
    await openPapa();
    expect(screen.getByTestId('foliage-quiet', { includeHiddenElements: true })).toBeOnTheScreen();

    await say('he cannot breathe');
    await screen.findByTestId('emergency-bar');

    expect(screen.queryByTestId('foliage-quiet', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId('twig', { includeHiddenElements: true })).toBeNull();
  });

  it('shows a red that could not be saved, says so, and saves it on "Try again"', async () => {
    await openPapa();
    const real = db.run.bind(db);
    const run = jest.spyOn(db, 'run').mockImplementation(async (sql, args) => {
      if (/INSERT INTO messages/.test(sql)) throw new Error('SQLITE_FULL');
      return real(sql, args);
    });

    await say('he cannot breathe');

    await screen.findByText('This result is not saved on the phone yet. If you leave this chat now, it may be lost.');
    expect(screen.getByRole('button', { name: 'Call 112' })).toBeOnTheScreen();

    run.mockRestore();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(screen.queryByText('This result is not saved on the phone yet. If you leave this chat now, it may be lost.')).toBeNull());
    expect((await listCheckins(db))[0]).toMatchObject({ light: 'red' });
  });

  it('never loses a red that could not be saved, even if its check-in is replaced meanwhile', async () => {
    await openPapa();
    const [{ id }] = await allCheckins();
    const real = db.run.bind(db);
    const run = jest.spyOn(db, 'run').mockImplementation(async (sql, args) => {
      if (/INSERT INTO messages/.test(sql)) throw new Error('SQLITE_FULL');
      return real(sql, args);
    });
    await say('he cannot breathe');
    await screen.findByText('This result is not saved on the phone yet. If you leave this chat now, it may be lost.');

    // The result page would find nothing, and its "Finish the chat" would begin a calm new one.
    expect(screen.queryByRole('button', { name: 'See the full result' })).toBeNull();
    expect(screen).toHavePathname('/chat/papa');

    // Another chat with Papa, opened from elsewhere, takes away a check-in with nothing said in it.
    run.mockRestore();
    await deleteIfNothingSaid(db, id);
    expect(await getCheckin(db, id)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    await fireEvent.press(await screen.findByRole('button', { name: 'See the full result' }));
    expect(await screen.findByText(`Result stand-in for ${id}`)).toBeOnTheScreen();
    expect(await getCheckin(db, id)).toMatchObject({ light: 'red', complaint: 'he cannot breathe' });
  });

  it('shows no emergency buttons when the check-in ends green', async () => {
    await openPapa();
    await runToGreen();

    expect(screen.queryByRole('button', { name: 'Call 112' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Nearest emergency department' })).not.toBeOnTheScreen();
  });
});

describe('Care chat: a red that must not slip away', () => {
  /** A smart chat whose next reply is held back until the test lets it go. */
  async function smartChatWaiting() {
    mockSupabase.mockReturnValue({} as ReturnType<typeof getSupabase>);
    mockUser.mockResolvedValue('user-1');
    await setSetting(db, 'aiChat', 'on');
    let answer: (turn: Awaited<ReturnType<typeof sendCareChat>>) => void = () => undefined;
    mockSend.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    await openPapa();
    await say('something feels very wrong inside');
    await waitFor(() => expect(mockSend).toHaveBeenCalled());
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(screen).toHavePathname('/family');
    return (light: 'red' | 'green') =>
      act(async () => {
        answer({
          message: 'Please get help.',
          options: [],
          done: true,
          result: { light, heading: 'Heading', reasons: [], doNow: ['Call 112'], watchFor: [], howToWatch: [], doctor: 'Now' },
        });
        await jest.advanceTimersByTimeAsync(100);
      });
  }

  it('shows the result when a red reply arrives after the person has left the chat', async () => {
    const answer = await smartChatWaiting();
    await answer('red');

    const [{ id, light }] = await allCheckins();
    expect(light).toBe('red');
    expect(await screen.findByText(`Result stand-in for ${id}`)).toBeOnTheScreen();
  });

  it('shows the way to 112 even when that late red could not be saved', async () => {
    const answer = await smartChatWaiting();
    const real = db.run.bind(db);
    jest.spyOn(db, 'run').mockImplementation(async (sql, args) => {
      if (/SET ended_at/.test(sql)) throw new Error('SQLITE_FULL');
      return real(sql, args);
    });
    await answer('red');

    const [{ id }] = await allCheckins();
    expect(await screen.findByText(`Result stand-in for ${id}`)).toBeOnTheScreen();
  });

  it('stays quiet when the account the red belongs to has been closed: someone else may be signed in', async () => {
    const answer = await smartChatWaiting();
    const closed = async () => Promise.reject(new Error('The database is closed'));
    const calls = [jest.spyOn(db, 'run'), jest.spyOn(db, 'all'), jest.spyOn(db, 'first'), jest.spyOn(db, 'tx')];
    for (const call of calls) call.mockImplementation(closed as never);
    await answer('red');
    for (const call of calls) call.mockRestore();

    expect(screen.queryByText(/Result stand-in/)).toBeNull();
    expect(screen).toHavePathname('/family');
  });

  it('interrupts nothing for a calm reply that arrives after the person has left', async () => {
    mockSend.mockReset();
    const answer = await smartChatWaiting();
    await answer('green');
    expect(screen).toHavePathname('/family');
  });

  it('does not let the second tap of a double tap start a new chat over a red that has just appeared', async () => {
    await openPapa();
    await say('he cannot breathe');
    const again = await screen.findByRole('button', { name: 'Start a new check-in' });

    await fireEvent.press(again);
    expect(screen.getByTestId('emergency-bar')).toBeOnTheScreen();
    expect(await allCheckins()).toHaveLength(1);

    await act(async () => {
      jest.advanceTimersByTime(ANSWER_GUARD_MS);
    });
    await fireEvent.press(again);
    await waitFor(() => expect(screen.queryByTestId('emergency-bar')).toBeNull());
    expect(await allCheckins()).toHaveLength(2);
  });

  it('says what leaving would cost, after what to do first, and saves when the app is put away', async () => {
    const listeners: ((state: string) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      listeners.push(listener as (state: string) => void);
      return { remove: () => listeners.splice(listeners.indexOf(listener as (state: string) => void), 1) } as never;
    });
    await openPapa();
    const real = db.run.bind(db);
    const run = jest.spyOn(db, 'run').mockImplementation(async (sql, args) => {
      if (/INSERT INTO messages/.test(sql)) throw new Error('SQLITE_FULL');
      return real(sql, args);
    });
    await say('he cannot breathe');

    await screen.findByText('This result is not saved on the phone yet. If you leave this chat now, it may be lost.');
    const tree = JSON.stringify(screen.toJSON());
    expect(tree.indexOf('"testID":"not-saved"')).toBeGreaterThan(tree.indexOf('"testID":"red-nearest"'));

    run.mockRestore();
    await act(async () => {
      for (const listener of [...listeners]) listener('background');
      await jest.advanceTimersByTimeAsync(100);
    });
    expect((await listCheckins(db))[0]).toMatchObject({ light: 'red' });
    await waitFor(() => expect(screen.queryByTestId('not-saved')).toBeNull());
  });

  it('offers 112 while an unfinished check-in is waiting to be carried on', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const id = await startCheckin(db, 'papa', true);
    await addMessage(db, id, { role: 'user', text: 'a mild cold' });
    await openChat();

    await fireEvent.press(await screen.findByRole('button', { name: 'In an emergency, call 112' }));
    expect(open).toHaveBeenCalledWith('tel:112');
  });

  it('stops reading aloud when 112 is pressed, so nothing talks over the call', async () => {
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await openPapa();
    await say('he cannot breathe');
    const call = await screen.findByRole('button', { name: 'Call 112' });
    const stop = jest.spyOn(Speech, 'stop');
    stop.mockClear();

    await fireEvent.press(call);
    expect(stop).toHaveBeenCalled();
  });
});

describe('Care chat: choosing the smart chat', () => {
  const CONSENT_TITLE = "Use Sukoon's smart chat?";
  const CONSENT_BODY =
    "Smart chat understands replies in your own words. To do that, Sukoon sends the conversation and your family member's details (relation, age, gender, conditions, medicines, allergies, family history, the last check-in, and the weather if it is on) to an AI service called Groq. Names of people in your family list are taken out first; please don't type other names. This applies to everyone in your family; you can change it in Settings.";
  const AI_BANNER = 'Smart chat by AI — not a doctor';
  const PRACTICE = 'Practice conversation — not a medical assessment';
  const AI_TAG = 'AI suggestion — not a medical assessment';
  const FIRST_QUESTION = 'How long has it been?';

  /** Every sentence of it is there, one to a line. */
  const expectConsentBody = () => {
    for (const sentence of CONSENT_BODY.split(/(?<=\.) /)) expect(screen.getByText(sentence)).toBeOnTheScreen();
  };

  const signIn = () => {
    mockSupabase.mockReturnValue({} as ReturnType<typeof getSupabase>);
    mockUser.mockResolvedValue('user-1');
  };
  const modelSays = (message: string, options: string[] = []) =>
    mockSend.mockResolvedValueOnce({ message, options, done: false });

  describe('the consent sheet', () => {
    it('is shown first, with its words, when the smart chat could be used and was never answered', async () => {
      signIn();

      await openChat('papa');

      expect(await screen.findByText(CONSENT_TITLE)).toBeOnTheScreen();
      expectConsentBody();
      expect(screen.getByRole('button', { name: 'Allow' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Use the practice chat' })).toBeOnTheScreen();
      // Nothing opened, saved or sent before the answer.
      expect(screen.queryByText(OPENING)).not.toBeOnTheScreen();
      expect(await allCheckins()).toEqual([]);
      expect(await getSetting(db, 'aiChat')).toBeNull();
      expect(mockSend).not.toHaveBeenCalled();
    });

    it('says the same words for the account holder, with no relation in them', async () => {
      signIn();
      await saveMember(db, member({ id: 'me', name: 'Asha', age: 40, relation: 'Self' }));

      await openChat('me');

      await screen.findByText(CONSENT_TITLE);
      expectConsentBody();
      expect(screen.queryByText(/Self's/)).not.toBeOnTheScreen();
    });

    it('"Allow" saves the answer and opens the smart chat', async () => {
      signIn();
      await openChat('papa');

      await tap('Allow');

      await screen.findByText(OPENING);
      expect(await getSetting(db, 'aiChat')).toBe('on');
      // The question slides away over the chat that has opened.
      await waitFor(() => expect(screen.queryByText(CONSENT_TITLE)).not.toBeOnTheScreen());
      expect(screen.getByText(AI_BANNER)).toBeOnTheScreen();
      expect(screen.queryByText(PRACTICE)).not.toBeOnTheScreen();
      const [checkin] = await allCheckins();
      expect(checkin.practice).toBe(false);

      modelSays(FIRST_QUESTION, ['A day', 'More']);
      await say('stomach ache');
      expect(await screen.findByText(FIRST_QUESTION)).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'A day' })).toBeOnTheScreen();
      expect(mockSend).toHaveBeenCalledTimes(1);
      // The name stays on the phone: the opening line goes out with the relation instead.
      expect(JSON.stringify(mockSend.mock.calls[0][0])).not.toContain('Papa');
    });

    it('"Use the practice chat" saves the answer, opens the practice chat and never calls the AI', async () => {
      signIn();
      await openChat('papa');

      await tap('Use the practice chat');

      await screen.findByText(OPENING);
      expect(await getSetting(db, 'aiChat')).toBe('off');
      expect(screen.getByText(PRACTICE)).toBeOnTheScreen();
      expect(screen.queryByText(AI_BANNER)).not.toBeOnTheScreen();
      expect((await allCheckins())[0].practice).toBe(true);

      await say('stomach ache');
      await screen.findByText(questionText(0));
      expect(mockSend).not.toHaveBeenCalled();
    });

    it('asks only once: the next time it opens straight into the chat that was chosen', async () => {
      signIn();
      const first = await openChat('papa');
      await tap('Use the practice chat');
      await screen.findByText(OPENING);
      await first.unmount();

      await openChat('papa');

      await screen.findByText(OPENING);
      expect(screen.queryByText(CONSENT_TITLE)).not.toBeOnTheScreen();
      expect(screen.getByText(PRACTICE)).toBeOnTheScreen();
    });

    it('leaves the chat without saving anything when it is dismissed', async () => {
      signIn();
      await openChat('papa');
      await screen.findByText(CONSENT_TITLE);

      await fireEvent.press(screen.getByTestId('sheet-backdrop'));

      await waitFor(() => expect(screen).not.toHavePathname('/chat/papa'));
      expect(await getSetting(db, 'aiChat')).toBeNull();
      expect(await allCheckins()).toEqual([]);
      expect(mockSend).not.toHaveBeenCalled();
    });

    it('stays on the question, and says so, when "Allow" could not be saved', async () => {
      signIn();
      await openChat('papa');
      await screen.findByText(CONSENT_TITLE);
      jest.spyOn(db, 'run').mockRejectedValue(new Error('disk full'));

      await tap('Allow');

      expect(await screen.findByText('Your choice was not saved. Please try again.')).toBeOnTheScreen();
      expect(screen.getByText(CONSENT_TITLE)).toBeOnTheScreen();
      expect(screen.queryByText(OPENING)).not.toBeOnTheScreen();
      expect(mockSend).not.toHaveBeenCalled();
    });

    it('opens the practice chat for a decline that could not be saved, and sends nothing', async () => {
      signIn();
      await openChat('papa');
      await screen.findByText(CONSENT_TITLE);
      const run = db.run.bind(db);
      jest.spyOn(db, 'run').mockImplementation(async (sql, args) => {
        if (sql.includes('INTO settings')) throw new Error('disk full');
        return run(sql, args);
      });

      await tap('Use the practice chat');

      await screen.findByText(OPENING);
      expect(screen.getByText(PRACTICE)).toBeOnTheScreen();
      expect(mockSend).not.toHaveBeenCalled();
    });
  });

  describe('which chat opens', () => {
    it('is the smart chat when it is allowed and someone is signed in', async () => {
      signIn();
      await setSetting(db, 'aiChat', 'on');

      await openChat('papa');

      await screen.findByText(OPENING);
      expect(screen.queryByText(CONSENT_TITLE)).not.toBeOnTheScreen();
      expect(screen.getByTestId('ai-banner')).toBeOnTheScreen();
      expect(screen.queryByTestId('practice-banner')).not.toBeOnTheScreen();
    });

    it('offers to report a reply in the smart chat, by email with the latest reply', async () => {
      signIn();
      await setSetting(db, 'aiChat', 'on');
      const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
      open.mockClear();

      await openChat('papa');
      await screen.findByText(OPENING);
      await fireEvent.press(screen.getByRole('button', { name: 'Report a reply' }));

      await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
      const url = String(open.mock.calls[0][0]);
      expect(url.startsWith('mailto:')).toBe(true);
      expect(decodeURIComponent(url)).toContain(OPENING);
    });

    it('has no report button on the practice chat, whose words are written in the app', async () => {
      await setSetting(db, 'aiChat', 'off');

      await openChat('papa');

      await screen.findByTestId('practice-banner');
      expect(screen.queryByRole('button', { name: 'Report a reply' })).not.toBeOnTheScreen();
    });

    it('adds a Hinglish line to the AI notice, the way the practice notice does', async () => {
      signIn();
      await setSetting(db, 'aiChat', 'on');

      await openChat('papa', 'Hinglish');

      await screen.findByTestId('ai-banner');
      expect(screen.getByText(AI_BANNER)).toBeOnTheScreen();
      expect(screen.getByText('AI se baatcheet — doctor nahi')).toBeOnTheScreen();
    });

    it('adds a Hindi line to the AI notice in Devanagari', async () => {
      signIn();
      await setSetting(db, 'aiChat', 'on');

      await openChat('papa', 'Hindi');

      await screen.findByTestId('ai-banner');
      expect(screen.getByText(AI_BANNER)).toBeOnTheScreen();
      expect(screen.getByText('AI से बातचीत — डॉक्टर नहीं')).toBeOnTheScreen();
    });

    it('adds no second line to the AI notice in English', async () => {
      signIn();
      await setSetting(db, 'aiChat', 'on');

      await openChat('papa', 'English');

      await screen.findByTestId('ai-banner');
      expect(screen.getByText(AI_BANNER)).toBeOnTheScreen();
      expect(screen.queryByText('AI se baatcheet — doctor nahi')).not.toBeOnTheScreen();
      expect(screen.queryByText('AI से बातचीत — डॉक्टर नहीं')).not.toBeOnTheScreen();
    });

    it('is the practice chat when the smart chat was declined, and no question is asked', async () => {
      signIn();
      await setSetting(db, 'aiChat', 'off');

      await openChat('papa');

      await screen.findByText(OPENING);
      expect(screen.queryByText(CONSENT_TITLE)).not.toBeOnTheScreen();
      expect(screen.getByTestId('practice-banner')).toBeOnTheScreen();
    });

    it('is the practice chat, with no question, when nobody is signed in, even if it was allowed', async () => {
      await setSetting(db, 'aiChat', 'on');
      mockSupabase.mockReturnValue({} as ReturnType<typeof getSupabase>); // a client, but no saved account

      await openChat('papa');

      await screen.findByText(OPENING);
      expect(screen.getByTestId('practice-banner')).toBeOnTheScreen();
      await say('stomach ache');
      await screen.findByText(questionText(0));
      expect(mockSend).not.toHaveBeenCalled();
    });

    it('is the practice chat, with no question, when the build has no Supabase', async () => {
      mockUser.mockResolvedValue('user-1');
      await setSetting(db, 'aiChat', 'on');

      await openChat('papa');

      await screen.findByText(OPENING);
      expect(screen.getByTestId('practice-banner')).toBeOnTheScreen();
    });

    it('asks nothing of a person who is not signed in and has not chosen', async () => {
      await openChat('papa');

      await screen.findByText(OPENING);
      expect(screen.queryByText(CONSENT_TITLE)).not.toBeOnTheScreen();
      expect(await getSetting(db, 'aiChat')).toBeNull();
    });

    it('does not ask about someone who is not in the family', async () => {
      signIn();

      await openChat('nobody');

      expect(await screen.findByText("We couldn't find this person.")).toBeOnTheScreen();
      expect(screen.queryByText(CONSENT_TITLE)).not.toBeOnTheScreen();
    });
  });

  describe('a smart chat', () => {
    beforeEach(async () => {
      signIn();
      await setSetting(db, 'aiChat', 'on');
    });

    it('shows its result tagged as an AI suggestion, and the emergency backstop never calls the AI', async () => {
      await openChat('papa');
      await screen.findByText(OPENING);

      await say('saans nahi aa rahi');

      // Written in Hinglish, so the finished card is in Hinglish.
      await screen.findByRole('button', { name: 'Poora nateeja dekhein' });
      const card = screen.getByTestId('finished-card');
      expect(within(card).getByText('Turant madad ki zaroorat')).toBeOnTheScreen();
      expect(screen.getByText(AI_TAG)).toBeOnTheScreen();
      expect(screen.queryByText('Practice result')).not.toBeOnTheScreen();
      expect(mockSend).not.toHaveBeenCalled();
      const [checkin] = await listCheckins(db);
      expect(checkin).toMatchObject({ practice: false, light: 'red' });
    });

    it('shows the existing "couldn\'t reply" notice with Try again when the AI cannot be reached', async () => {
      await openChat('papa');
      await screen.findByText(OPENING);
      mockSend.mockRejectedValueOnce(new Error('offline'));

      await say('stomach ache');

      expect(await screen.findByText("Sukoon couldn't reply. Check the internet and try again.")).toBeOnTheScreen();
      // Their words are saved and shown; nothing half-saved after them.
      expect(userBubbles().map((b) => b.props.accessibilityLabel)).toEqual(['You: stomach ache']);
      const [checkin] = await listCheckins(db);
      expect((await messagesFor(db, checkin.id)).map((m) => m.role)).toEqual(['assistant', 'user']);

      modelSays(FIRST_QUESTION, ['A day', 'More']);
      await tap('Try again');

      expect(await screen.findByText(FIRST_QUESTION)).toBeOnTheScreen();
      expect(screen.queryByText("Sukoon couldn't reply. Check the internet and try again.")).not.toBeOnTheScreen();
      expect(userBubbles()).toHaveLength(1);
    });

    describe('left unfinished', () => {
      async function leaveSmartOpen(trailingUser?: string) {
        const id = await startCheckin(db, 'papa', false);
        await addMessage(db, id, { role: 'assistant', text: OPENING });
        await addMessage(db, id, { role: 'user', text: 'stomach ache' });
        await setComplaint(db, id, 'stomach ache');
        await addMessage(db, id, { role: 'assistant', text: FIRST_QUESTION, options: ['A day', 'More'] });
        if (trailingUser !== undefined) await addMessage(db, id, { role: 'user', text: trailingUser });
        return id;
      }

      it('is offered back and carried on from storage with no call to the AI, even offline', async () => {
        const id = await leaveSmartOpen();
        mockSend.mockRejectedValue(new Error('offline'));
        mockUser.mockResolvedValue('user-1');

        await openChat('papa');
        expect(await screen.findByText('Carry on from last time?')).toBeOnTheScreen();
        expect(screen.getByText('“stomach ache”')).toBeOnTheScreen();
        await tap('Continue');

        expect(await screen.findByText(FIRST_QUESTION)).toBeOnTheScreen();
        expect(screen.getByRole('button', { name: 'A day' })).toBeOnTheScreen();
        expect(screen.getByRole('button', { name: 'More' })).toBeOnTheScreen();
        expect(screen.getByTestId('ai-banner')).toBeOnTheScreen();
        expect(screen.queryByText("Sukoon couldn't reply. Check the internet and try again.")).not.toBeOnTheScreen();
        expect(mockSend).not.toHaveBeenCalled();
        expect(await messagesFor(db, id)).toHaveLength(3);
        expect(await listCheckins(db)).toHaveLength(1);
      });

      it.each([
        ['the choice is now the practice chat', undefined, async () => setSetting(db, 'aiChat', 'off')],
        ['the choice is now the practice chat, with an answer waiting for its reply', 'A day', async () => setSetting(db, 'aiChat', 'off')],
        ['nobody is signed in any more', undefined, async () => { mockUser.mockResolvedValue(null); }],
        ['nobody is signed in any more, with an answer waiting for its reply', 'A day', async () => { mockUser.mockResolvedValue(null); }],
        ['the build has no Supabase', 'A day', async () => { mockSupabase.mockReturnValue(null); }],
      ])('is not offered or resumed, and nothing is sent, when %s: a practice chat opens', async (_name, trailing, arrange) => {
        const id = await leaveSmartOpen(trailing);
        await arrange();

        await openChat('papa');

        await screen.findByText(OPENING);
        expect(screen.queryByText('Carry on from last time?')).not.toBeOnTheScreen();
        expect(screen.getByTestId('practice-banner')).toBeOnTheScreen();
        expect(screen.queryByTestId('ai-banner')).not.toBeOnTheScreen();
        expect(screen.queryByText(FIRST_QUESTION)).not.toBeOnTheScreen();
        expect(screen.queryByText("Sukoon couldn't reply. Check the internet and try again.")).not.toBeOnTheScreen();
        expect(mockSend).not.toHaveBeenCalled();
        // The smart check-in stays as it was, unfinished, for History; the new one is practice.
        expect(await getCheckin(db, id)).toMatchObject({ endedAt: null, practice: false });
        expect(await messagesFor(db, id)).toHaveLength(trailing === undefined ? 3 : 4);
        expect((await allCheckins()).map((c) => c.practice).sort()).toEqual([false, true]);

        // And the chat that opened is the practice chat all the way: still no call to the AI.
        await say('stomach ache');
        await screen.findByText(questionText(0));
        expect(mockSend).not.toHaveBeenCalled();
      });

      it('shows the reply notice when the last answer is waiting for a reply that cannot come yet', async () => {
        const id = await leaveSmartOpen('A day');
        mockSend.mockRejectedValueOnce(new Error('offline'));

        await openChat('papa');
        await tap('Continue');

        expect(await screen.findByText("Sukoon couldn't reply. Check the internet and try again.")).toBeOnTheScreen();
        expect(userBubbles().map((b) => b.props.accessibilityLabel)).toEqual(['You: stomach ache', 'You: A day']);
        expect(await messagesFor(db, id)).toHaveLength(4);

        modelSays('Any fever?', ['Yes', 'No']);
        await tap('Try again');

        expect(await screen.findByText('Any fever?')).toBeOnTheScreen();
        expect(mockSend).toHaveBeenCalledTimes(2);
        expect(await messagesFor(db, id)).toHaveLength(5);
      });

      it('starts fresh with the engine chosen now, leaving the smart check-in as it was', async () => {
        const old = await leaveSmartOpen();

        await openChat('papa');
        expect(await screen.findByText('Carry on from last time?')).toBeOnTheScreen();
        await setSetting(db, 'aiChat', 'off'); // withdrawn while the offer is on the screen
        await tap('Start again');

        await screen.findByText(OPENING);
        expect(screen.getByTestId('practice-banner')).toBeOnTheScreen();
        expect(await getCheckin(db, old)).toMatchObject({ endedAt: null, practice: false });
        expect((await allCheckins()).map((c) => c.practice).sort()).toEqual([false, true]);
        expect(mockSend).not.toHaveBeenCalled();
      });
    });
  });
});

let made = 0;
/** For a check-in that was begun some time ago. */
const at = (iso: string) => ({ now: () => iso, newId: () => `old-${++made}` });

/** Every word a person can see, in order. */
function wordsOnScreen(): string[] {
  const found: string[] = [];
  const walk = (node: unknown): void => {
    if (typeof node === 'string') found.push(node);
    else if (Array.isArray(node)) node.forEach(walk);
    else if (node !== null && typeof node === 'object') walk((node as { children?: unknown }).children);
  };
  walk(screen.toJSON());
  return found.filter((text) => text.trim() !== '');
}
const inHindi = { ...routes, _layout: layoutIn('Hindi') };

describe('Care chat: while it opens', () => {
  it('shows who it is about, a way back and the typing dots, and never an empty page', async () => {
    let open: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (open = resolve));
    const start = PracticeEngine.prototype.start;
    jest.spyOn(PracticeEngine.prototype, 'start').mockImplementationOnce(async function (this: PracticeEngine, ctx) {
      await gate;
      return start.call(this, ctx);
    });

    await openChat('papa');

    expect(await screen.findByRole('header', { name: 'Papa' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Back' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Sukoon is writing…')).toBeOnTheScreen();
    expect(screen.getByText(STILL_LISTENING)).toBeOnTheScreen();

    await act(async () => open());
    expect(await screen.findByText(OPENING)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Sukoon is writing…')).toBeNull();
  });
});

describe('Care chat: one check-in in particular, from History', () => {
  async function leave(practice: boolean, complaint: string, startedAt?: string) {
    const id = await startCheckin(db, 'papa', practice, startedAt === undefined ? undefined : at(startedAt));
    await addMessage(db, id, { role: 'assistant', text: OPENING });
    await addMessage(db, id, { role: 'user', text: complaint });
    await setComplaint(db, id, complaint);
    return id;
  }

  it('offers the one that was tapped, not the newest', async () => {
    const older = await leave(true, 'back pain', '2026-10-01T10:00:00.000Z');
    await leave(true, 'cough', '2026-10-20T10:00:00.000Z');
    await setSetting(db, 'language', 'English');

    await renderScreens(routes, `/chat/papa?checkin=${older}`);

    expect(await screen.findByText('“back pain”')).toBeOnTheScreen();
    expect(screen.queryByText('“cough”')).toBeNull();
    // Its answers may be out of date by now, so the day is there in full.
    expect(screen.getByText(/1 Oct 2026/)).toBeOnTheScreen();
    expect(screen.getByText('This was a while ago. If things have changed, start again.')).toBeOnTheScreen();
  });

  it('shows a smart one to read while the smart chat is off, sends nothing, and starts a new one', async () => {
    const id = await leave(false, 'back pain');
    await setSetting(db, 'language', 'English');
    await setSetting(db, 'aiChat', 'off');

    await renderScreens(routes, `/chat/papa?checkin=${id}`);

    expect(await screen.findByLabelText('You: back pain')).toBeOnTheScreen();
    expect(screen.getByText(/You can read this smart chat/)).toBeOnTheScreen();
    expect(screen.queryByTestId('composer-input')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Start a new check-in' }));
    expect(await screen.findByTestId('composer-input')).toBeOnTheScreen();
    expect(screen.getByTestId('practice-banner')).toBeOnTheScreen();
    expect(mockSend).not.toHaveBeenCalled();
  });
});

describe('Care chat: changing an answer', () => {
  it('asks the question again and forgets the answer to it', async () => {
    await openPapa();
    await say('stomach ache');
    await screen.findByText(questionText(0));
    await tap('Not sure');
    await screen.findByText(questionText(1));

    await fireEvent.press(await screen.findByRole('button', { name: 'Change my last answer' }));

    await waitFor(() => expect(screen.queryByText(questionText(1))).toBeNull());
    expect(await lateEnough('None of these')).not.toBeSelected();
    expect(screen.queryByLabelText('You: Not sure')).toBeNull();
    expect(screen.getByText('0 of 8 questions answered')).toBeOnTheScreen();

    await tap('None of these');
    expect(await screen.findByText(questionText(1))).toBeOnTheScreen();
  });
});

describe('Care chat: a tapped answer', () => {
  it('is seen lit after a save that is done at once, and then the next question comes', async () => {
    await openPapa();
    await say('stomach ache');
    await screen.findByText(questionText(0));

    await tap('None of these');

    expect(screen.getByRole('button', { name: 'None of these' })).toBeSelected();
    expect(await screen.findByText(questionText(1))).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'None of these' })).toBeNull();
    expect(screen.getByLabelText('You: None of these')).toBeOnTheScreen();
  });

  it('that could not be taken back says so in its own words and can be tried again', async () => {
    await openPapa();
    await say('stomach ache');
    await screen.findByText(questionText(0));
    await tap('Not sure');
    await screen.findByText(questionText(1));
    const broken = jest.spyOn(db, 'tx').mockRejectedValue(new Error('disk full'));

    await fireEvent.press(await screen.findByRole('button', { name: 'Change my last answer' }));
    expect(await screen.findByText('Your answer was not changed. Please try again.')).toBeOnTheScreen();

    broken.mockRestore();
    await fireEvent.press(screen.getByRole('button', { name: 'Change my last answer' }));
    await waitFor(() => expect(screen.queryByText(questionText(1))).toBeNull());
    expect(screen.queryByTestId('chat-notice')).toBeNull();
  });
});

describe('Care chat: a double tap', () => {
  it('opens the result once, so one Back returns to the chat', async () => {
    await openPapa();
    await say('he cannot breathe');
    await screen.findByRole('button', { name: 'See the full result' });

    await doublePress('See the full result');
    await screen.findByText(/^Result stand-in for/);
    await act(async () => router.back());

    expect(screen).toHavePathname('/chat/papa');
  });
});

describe('Care chat: speaking', () => {
  const FIRST_NOTE = /Voice typing uses Google's speech service/;

  beforeEach(() => {
    resetRecognition();
    recognition.available = true;
  });
  afterEach(() => resetRecognition());

  it('says where the voice goes in the thread, the first time only', async () => {
    const first = await openPapa();
    await fireEvent.press(screen.getByRole('button', { name: 'Speak' }));
    const note = await within(screen.getByTestId('chat-thread')).findByText(FIRST_NOTE);
    expect(note).toBeOnTheScreen();
    await first.unmount();

    await openPapa();
    await fireEvent.press(screen.getByRole('button', { name: 'Speak' }));
    await screen.findByRole('button', { name: 'Stop' });
    expect(screen.queryByText(FIRST_NOTE)).toBeNull();
  });

  it('stops when an answer is tapped, and the next question is then read aloud', async () => {
    await setSetting(db, 'readAloud', 'on');
    await openPapa();
    await say('stomach ache');
    await screen.findByText(questionText(0));
    await fireEvent.press(screen.getByRole('button', { name: 'Speak' }));
    await screen.findByRole('button', { name: 'Stop' });
    jest.mocked(Speech.speak).mockClear();

    await tap('None of these');
    await screen.findByText(questionText(1));

    expect(recognition.aborted).toBe(1);
    expect(screen.getByRole('button', { name: 'Speak' })).toBeOnTheScreen();
    await waitFor(() => expect(Speech.speak).toHaveBeenCalledWith(questionText(1), expect.anything()));
  });

  it('is not talked over: a reply that comes while the microphone is open is not read aloud, but a red is', async () => {
    await setSetting(db, 'readAloud', 'on');
    await openPapa();
    let answer: () => void = () => undefined;
    const reply = PracticeEngine.prototype.reply;
    const slow = jest.spyOn(PracticeEngine.prototype, 'reply').mockImplementation(async function (this: PracticeEngine, text) {
      await new Promise<void>((resolve) => (answer = resolve));
      return reply.call(this, text);
    });
    await say('stomach ache');
    await fireEvent.press(await screen.findByRole('button', { name: 'Speak' }));
    await screen.findByRole('button', { name: 'Stop' });
    jest.mocked(Speech.speak).mockClear();

    await act(async () => answer());
    await screen.findByText(questionText(0));
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(Speech.speak).not.toHaveBeenCalled();

    slow.mockRestore();
    await say('he cannot breathe');
    await screen.findByTestId('emergency-bar');
    await waitFor(() => expect(Speech.speak).toHaveBeenCalled());
  });

  it('says how to allow the microphone, with the way to the phone\'s settings', async () => {
    recognition.permission = false;
    const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    await openPapa();

    await fireEvent.press(screen.getByRole('button', { name: 'Speak' }));

    expect(await screen.findByText(/Turn it on in your phone's settings/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Open phone settings' }));
    expect(settings).toHaveBeenCalled();
  });
});

describe('Care chat: in Hindi from end to end', () => {
  // Fixed English that the product requires word for word, and the name as the family wrote it.
  const FIXED = /Practice conversation — not a medical assessment|Practice result|Papa/g;
  const latin = () => wordsOnScreen().filter((text) => /[A-Za-z]{2,}/.test(text.replace(FIXED, '')));

  it('has no English left on the chat, its questions or a red result', async () => {
    await renderScreens(inHindi, '/chat/papa');
    await screen.findByTestId('composer-input');
    expect(latin()).toEqual([]);

    await say('पेट में दर्द है');
    await screen.findByText(questionBanks.Hindi[0].message);
    expect(latin()).toEqual([]);

    await say('साँस नहीं आ रही');
    expect(within(await screen.findByTestId('emergency-bar')).getByRole('button', { name: '112 पर कॉल करें' })).toBeOnTheScreen();
    expect(latin()).toEqual([]);
  });

  it('has none when an unfinished check-in is waiting, or the person is not found', async () => {
    const id = await startCheckin(db, 'papa', true, at('2026-10-01T10:00:00.000Z'));
    await addMessage(db, id, { role: 'user', text: 'पेट में दर्द' });
    await setComplaint(db, id, 'पेट में दर्द');
    const first = await renderScreens(inHindi, '/chat/papa');
    await screen.findByText('पिछली बातचीत आगे बढ़ाएँ?');
    expect(latin()).toEqual([]);
    await first.unmount();

    await renderScreens(inHindi, '/chat/nobody');
    await screen.findByText('यह व्यक्ति नहीं मिला।');
    expect(screen.getByRole('button', { name: 'इमरजेंसी में 112 पर कॉल करें' })).toBeOnTheScreen();
    expect(latin()).toEqual([]);
  });

  it('asks about the smart chat in the language of the app', async () => {
    mockSupabase.mockReturnValue({} as ReturnType<typeof getSupabase>);
    mockUser.mockResolvedValue('user-1');
    await renderScreens(inHindi, '/chat/papa');

    expect(await screen.findByText('सुकून की स्मार्ट चैट इस्तेमाल करें?')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'हाँ, इजाज़त है' })).toBeOnTheScreen();
    expect(screen.getByText('यह इसी फ़ोन पर रहती है, AI को कुछ नहीं भेजती।')).toBeOnTheScreen();
  });
});
