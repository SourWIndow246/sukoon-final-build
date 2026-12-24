// The sign-in screen: email, then the code from the email (6 to 10 digits; the project sends 8). Errors appear in plain words beside the
// field they belong to. The session is replaced by a stand-in; the real one is tested elsewhere.

import { act, render, screen, userEvent, within } from '@testing-library/react-native';
import { BackHandler, StyleSheet } from 'react-native';

import SignIn from '../../app/sign-in';
import { AuthProblem } from '../../src/auth/authCopy';
import type { Lang } from '../../src/domain/types';
import { LanguageProvider } from '../../src/i18n';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { stored } from '../i18n/fakeSecureStore';
import { keyboard, onAndroid } from '../ui/keyboardEvents';

jest.mock('expo-secure-store', () => jest.requireActual('../i18n/fakeSecureStore').secureStoreMock);

jest.mock('expo-router', () => {
  const { Text } = jest.requireActual('react-native');
  return { Redirect: ({ href }: { href: string }) => <Text>{`redirected to ${href}`}</Text> };
});

// The field shake is the motion kit's own (tested in tests/ui/motionGraphics.test.tsx); here only
// when the screen asks for it matters.
const mockShake = jest.fn();
jest.mock('../../src/ui/motion', () => ({
  ...jest.requireActual('../../src/ui/motion'),
  useShake: () => ({ style: {}, shake: mockShake }),
}));

// A stand-in session whose user can change while the screen is showing, and re-renders the
// screen when it does, as the real provider's state would.
let mockUserId: string | null = null;
const mockListeners = new Set<() => void>();
const mockSendCode = jest.fn();
const mockVerify = jest.fn();
const mockSignInWithGoogle = jest.fn();
let mockGoogleAvailable = false;
function mockSignIn(userId: string) {
  mockUserId = userId;
  mockListeners.forEach((listener) => listener());
}
jest.mock('../../src/auth/SessionProvider', () => {
  const { useSyncExternalStore } = jest.requireActual('react');
  const subscribe = (listener: () => void) => {
    mockListeners.add(listener);
    return () => mockListeners.delete(listener);
  };
  return {
    useSession: () => ({
      userId: useSyncExternalStore(subscribe, () => mockUserId),
      loading: false,
      sendCode: mockSendCode,
      verify: mockVerify,
      googleSignInAvailable: mockGoogleAvailable,
      signInWithGoogle: mockSignInWithGoogle,
      signOut: jest.fn(),
    }),
  };
});

function deferred() {
  let resolve!: () => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function renderSignIn(lang: Lang = 'English') {
  const user = userEvent.setup();
  await render(
    <LanguageProvider initialLang={lang}>
      <ThemeProvider>
        <SignIn />
      </ThemeProvider>
    </LanguageProvider>,
  );
  return user;
}

/** Makes the 30 seconds after a code was sent go by. */
async function halfAMinuteLater() {
  const later = Date.now() + 31_000;
  jest.spyOn(Date, 'now').mockReturnValue(later);
  await screen.findByRole('button', { name: 'Send a new code' });
}

let pressBack: () => boolean | null | undefined;

/** Type an email and press "Send code", leaving the screen on the code step. */
async function reachCodeStep(user: Awaited<ReturnType<typeof renderSignIn>>, email = '  Papa@Home.In ') {
  await user.type(screen.getByLabelText('Email address'), email);
  await user.press(screen.getByRole('button', { name: 'Send code' }));
}

afterEach(() => {
  jest.restoreAllMocks();
});

beforeEach(() => {
  stored.clear();
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_name, handler) => {
    pressBack = handler;
    return { remove: jest.fn() };
  });
  mockShake.mockReset();
  mockUserId = null;
  mockGoogleAvailable = false;
  mockSignInWithGoogle.mockReset().mockResolvedValue(undefined);
  mockSendCode.mockReset().mockResolvedValue(undefined);
  mockVerify.mockReset().mockResolvedValue(undefined);
});

describe('sign-in: already signed in', () => {
  it('shows nothing to sign in to and hands back to the gate', async () => {
    mockUserId = 'user-1';
    await renderSignIn();

    expect(screen.getByText('redirected to /')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Email address')).not.toBeOnTheScreen();
  });
});

describe('sign-in: email step', () => {
  it('starts with an email field and a "Send code" button', async () => {
    await renderSignIn();

    expect(screen.getByRole('header', { name: 'Log in' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Email address')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Send code' })).toBeEnabled();
  });

  it('says why it asks for an account, and only what is true about the records', async () => {
    await renderSignIn();

    expect(screen.getByText("Your family's records are saved on this phone, not in your account.")).toBeOnTheScreen();
  });

  it('has a plain, visible email field that takes the focus itself', async () => {
    await renderSignIn();

    const field = screen.getByLabelText('Email address');
    expect(screen.getByPlaceholderText('you@example.com')).toBe(field);
    expect(field).toHaveProp('autoFocus', true);
    expect(field).toHaveProp('editable', true);
    expect(field).toHaveProp('keyboardType', 'email-address');
    expect(field).not.toHaveStyle({ opacity: tokens.opacity.hidden });
    expect(field).not.toHaveStyle({ position: 'absolute' });
    expect(field).toHaveStyle({ borderWidth: tokens.border.strong });
    expect(StyleSheet.flatten(field.props.style).minHeight).toBeGreaterThanOrEqual(tokens.touch);
  });

  // The button was greyed out until then, with no word about why.
  it('says what is wrong with something that is not an email, instead of a button that does nothing', async () => {
    mockSendCode.mockRejectedValue(new AuthProblem('badEmail')); // as the session does, without the network
    const user = await renderSignIn();

    await reachCodeStep(user, 'papa@home');

    expect(screen.getByRole('alert', { name: "That email doesn't look right. Check it and try again." })).toBeOnTheScreen();
    expect(screen.getByLabelText('Email address')).toBeOnTheScreen();
  });

  it('asks for the code with the email as typed and moves on to the code step', async () => {
    const user = await renderSignIn();

    await reachCodeStep(user);

    expect(mockSendCode).toHaveBeenCalledWith('  Papa@Home.In ');
    expect(screen.getByText(/papa@home\.in/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Code from your email')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Email address')).not.toBeOnTheScreen();
  });

  it('never promises a code of a fixed length', async () => {
    const user = await renderSignIn();
    expect(screen.getByText(/we will send you a code/i)).toBeOnTheScreen();
    expect(screen.queryByText(/[0-9]-digit/)).not.toBeOnTheScreen();

    await reachCodeStep(user);
    expect(screen.getByText(/We sent a code to/)).toBeOnTheScreen();
    expect(screen.queryByText(/[0-9]-digit/)).not.toBeOnTheScreen();
    expect(screen.queryByLabelText(/[0-9]-digit/)).not.toBeOnTheScreen();
    expect(screen.queryByPlaceholderText(/[0-9]-digit/)).not.toBeOnTheScreen();
  });

  it('shows what went wrong beside the field, and stays on the email step', async () => {
    mockSendCode.mockRejectedValue(new AuthProblem('noSignal'));
    const user = await renderSignIn();

    await reachCodeStep(user);

    expect(screen.getByText("Couldn't reach the server. Check your internet and try again.")).toBeOnTheScreen();
    expect(screen.getByLabelText('Email address')).toBeOnTheScreen();
  });

  it('clears the error as soon as the email is edited', async () => {
    mockSendCode.mockRejectedValue(new AuthProblem('tooMany'));
    const user = await renderSignIn();
    await reachCodeStep(user);

    await user.type(screen.getByLabelText('Email address'), 'x');

    expect(screen.queryByText('Too many tries. Please wait a minute, then try again.')).not.toBeOnTheScreen();
  });

  it('does not send twice while the first request is still out', async () => {
    const pending = deferred();
    mockSendCode.mockReturnValue(pending.promise);
    const user = await renderSignIn();

    await reachCodeStep(user);
    expect(screen.getByRole('button', { name: 'Send code' })).toBeBusy(); // it shows that it is working
    await user.press(screen.getByRole('button', { name: 'Send code' }));

    expect(mockSendCode).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve());
  });
});

describe('sign-in: code step', () => {
  it('asks for the whole code when some of it is missing', async () => {
    mockVerify.mockRejectedValue(new AuthProblem('shortCode')); // as the session does, without the network
    const user = await renderSignIn();
    await reachCodeStep(user);

    await user.type(screen.getByLabelText('Code from your email'), '12345');
    await user.press(screen.getByRole('button', { name: 'Log in' }));

    expect(screen.getByRole('alert', { name: 'Enter the full code from your email.' })).toBeOnTheScreen();
  });

  it('is one visible number field, not a fixed row of boxes', async () => {
    const user = await renderSignIn();
    await reachCodeStep(user);

    // One plain, visible field that takes the focus itself: no invisible input laid over boxes.
    const field = screen.getByLabelText('Code from your email');
    expect(screen.getByPlaceholderText('Code from your email')).toBe(field);
    expect(field).toHaveProp('keyboardType', 'number-pad');
    expect(field).toHaveProp('maxLength', 10);
    expect(field).toHaveProp('autoFocus', true);
    expect(field).toHaveProp('autoComplete', 'one-time-code');
    expect(field).toHaveProp('textContentType', 'oneTimeCode');
    expect(field).toHaveProp('editable', true);
    expect(field).not.toHaveProp('caretHidden', true);
    expect(field).not.toHaveStyle({ opacity: tokens.opacity.hidden });
    expect(field).not.toHaveStyle({ position: 'absolute' });
    expect(field).toHaveStyle({ borderWidth: tokens.border.strong });
    expect(field).toHaveStyle({ minHeight: tokens.touch + tokens.space[4] }); // the whole field is the tap target
  });

  it('takes the focus when pressed, and 8 digits typed there', async () => {
    const user = await renderSignIn();
    await reachCodeStep(user);

    const field = screen.getByLabelText('Code from your email');
    await user.press(field);
    await user.type(field, '87654321');

    expect(field).toHaveProp('value', '87654321');
    expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled();
  });

  it('lets you type an 8-digit code and press Sign in', async () => {
    const user = await renderSignIn();
    await reachCodeStep(user);

    await user.type(screen.getByLabelText('Code from your email'), '12345678');
    expect(screen.getByLabelText('Code from your email')).toHaveProp('value', '12345678');
    expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled();
    await user.press(screen.getByRole('button', { name: 'Log in' }));

    expect(mockVerify).toHaveBeenCalledWith('  Papa@Home.In ', '12345678');
  });

  it('keeps only digits, at most ten, whatever is typed or pasted', async () => {
    const user = await renderSignIn();
    await reachCodeStep(user);

    await user.type(screen.getByLabelText('Code from your email'), '12 34a5678901234');

    expect(screen.getByLabelText('Code from your email')).toHaveProp('value', '1234567890');
  });

  it('signs in with the code and the email, then hands back to the gate once the session says so', async () => {
    mockVerify.mockImplementation(async () => mockSignIn('user-1')); // as the real session does on a good code
    const user = await renderSignIn();
    await reachCodeStep(user);

    await user.type(screen.getByLabelText('Code from your email'), '123456');
    await user.press(screen.getByRole('button', { name: 'Log in' }));

    expect(mockVerify).toHaveBeenCalledWith('  Papa@Home.In ', '123456');
    expect(screen.getByText('redirected to /')).toBeOnTheScreen();
  });

  it('shows a wrong code beside the field, keeps the digits and does not leave', async () => {
    mockVerify.mockRejectedValue(new AuthProblem('wrongCode'));
    const user = await renderSignIn();
    await reachCodeStep(user);

    await user.type(screen.getByLabelText('Code from your email'), '123456');
    await user.press(screen.getByRole('button', { name: 'Log in' }));

    expect(screen.getByText("That code didn't work. Check it, or ask for a new one.")).toBeOnTheScreen();
    expect(screen.getByLabelText('Code from your email')).toHaveProp('value', '123456');
    expect(screen.queryByText(/redirected to/)).not.toBeOnTheScreen();
  });

  it('gives the code field one shake when the code is not accepted', async () => {
    mockVerify.mockRejectedValue(new AuthProblem('wrongCode'));
    const user = await renderSignIn();
    await reachCodeStep(user);
    expect(mockShake).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Code from your email'), '123456');
    await user.press(screen.getByRole('button', { name: 'Log in' }));

    expect(mockShake).toHaveBeenCalledTimes(1);
  });

  it('can send a new code and says it did', async () => {
    const user = await renderSignIn();
    await reachCodeStep(user);
    mockSendCode.mockClear();

    // Another one at once would only be refused, so it says how long to wait.
    const waiting = screen.getByRole('button', { name: /^New code in \d+ s$/ });
    expect(waiting).toBeDisabled();

    await halfAMinuteLater();
    await user.press(screen.getByRole('button', { name: 'Send a new code' }));

    expect(mockSendCode).toHaveBeenCalledWith('  Papa@Home.In ');
    expect(screen.getByText('We sent you a new code.')).toBeOnTheScreen();
  });

  it('goes back to the email step, keeping the email, to fix a typo', async () => {
    const user = await renderSignIn();
    await reachCodeStep(user);

    await user.press(screen.getByRole('button', { name: 'Use a different email' }));

    expect(screen.getByLabelText('Email address')).toHaveProp('value', '  Papa@Home.In ');
    expect(screen.queryByLabelText('Code from your email')).not.toBeOnTheScreen();
  });

  it('can be come back to after "Use a different email" by mistake, for the address the code went to', async () => {
    const user = await renderSignIn();
    await reachCodeStep(user, 'papa@home.in');
    await user.press(screen.getByRole('button', { name: 'Use a different email' }));
    await user.type(screen.getByLabelText('Email address'), 'x');

    await user.press(screen.getByRole('button', { name: 'I already have a code' }));
    await user.type(screen.getByLabelText('Code from your email'), '123456');
    await user.press(screen.getByRole('button', { name: 'Log in' }));

    expect(mockVerify).toHaveBeenCalledWith('papa@home.in', '123456');
    expect(mockSendCode).toHaveBeenCalledTimes(1);
  });

  it('offers no code before one was sent', async () => {
    await renderSignIn();

    expect(screen.queryByRole('button', { name: 'I already have a code' })).not.toBeOnTheScreen();
  });
});

// Android may close the app while the person is in their mail app.
describe('sign-in: coming back from the mail app', () => {
  const MINUTE = 60_000;

  it('opens at the code again, and keeps the address but never the code', async () => {
    const user = await renderSignIn();
    await reachCodeStep(user, 'papa@home.in');
    await user.type(screen.getByLabelText('Code from your email'), '4321');
    expect([...stored.values()].join()).toContain('papa@home.in');
    expect([...stored.values()].join()).not.toContain('4321');
    await screen.unmount();

    mockGoogleAvailable = true;
    await renderSignIn();

    expect(screen.getByText(/We sent a code to papa@home\.in/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Code from your email')).toBeOnTheScreen();
  });

  it('starts from the beginning when that was long ago, and forgets the address', async () => {
    stored.set('codeSentTo', JSON.stringify({ email: 'papa@home.in', at: Date.now() - 11 * MINUTE }));
    await renderSignIn();

    expect(screen.getByLabelText('Email address')).toHaveProp('value', '');
    expect(stored.has('codeSentTo')).toBe(false);
  });

  it('forgets the address once someone is in', async () => {
    stored.set('codeSentTo', JSON.stringify({ email: 'papa@home.in', at: Date.now() - MINUTE }));
    mockUserId = 'user-1';
    await renderSignIn();

    expect(stored.has('codeSentTo')).toBe(false);
  });
});

describe("sign-in: the phone's Back button", () => {
  const goBack = async () => {
    let used: boolean | null | undefined;
    await act(async () => {
      used = pressBack();
    });
    return used;
  };

  it('goes one step back at a time, and leaves the app from the first', async () => {
    mockGoogleAvailable = true;
    const user = await renderSignIn();
    await user.press(screen.getByRole('button', { name: 'Use email instead' }));
    await reachCodeStep(user);

    expect(await goBack()).toBe(true);
    expect(screen.getByLabelText('Email address')).toBeOnTheScreen();
    expect(await goBack()).toBe(true);
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeOnTheScreen();
    expect(await goBack()).toBe(false);
  });
});

describe('sign-in: language', () => {
  it('is Hindi throughout when that was chosen, problems too', async () => {
    mockSendCode.mockRejectedValue(new AuthProblem('noSignal'));
    const user = await renderSignIn('Hindi');
    expect(screen.getByRole('header', { name: 'लॉग इन करें' })).toBeOnTheScreen();

    await user.type(screen.getByLabelText('ईमेल'), 'papa@home.in');
    await user.press(screen.getByRole('button', { name: 'कोड भेजें' }));

    expect(screen.getByRole('alert', { name: 'इंटरनेट नहीं मिला। जाँच कर फिर कोशिश करें।' })).toBeOnTheScreen();
  });

  it('can still be changed here, by someone who chose the wrong one', async () => {
    const user = await renderSignIn('Hindi');

    await user.press(screen.getByRole('button', { name: 'भाषा बदलें' }));
    await user.press(screen.getByRole('button', { name: /^English\./ }));

    expect(screen.getByRole('header', { name: 'Log in' })).toBeOnTheScreen();
  });
});

describe('sign-in: Google', () => {
  const googleButton = () => screen.getByRole('button', { name: 'Continue with Google' });

  it('starts at the email field when the build has no Google', async () => {
    await renderSignIn();

    expect(screen.getByLabelText('Email address')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Use Google instead' })).not.toBeOnTheScreen();
  });

  it('starts with the choice, and no email field, when the build has Google', async () => {
    mockGoogleAvailable = true;
    await renderSignIn();

    expect(googleButton()).toBeOnTheScreen();
    expect(StyleSheet.flatten(googleButton().props.style).minHeight).toBeGreaterThanOrEqual(tokens.touch);
    expect(screen.getByRole('button', { name: 'Use email instead' })).toBeOnTheScreen();
    expect(screen.getByText('Use your Google account, or get a code by email. No password needed.')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Email address')).not.toBeOnTheScreen();
  });

  it('signs in with Google once, and blocks a second press while it is busy', async () => {
    mockGoogleAvailable = true;
    const pending = deferred();
    mockSignInWithGoogle.mockReturnValue(pending.promise);
    const user = await renderSignIn();

    await user.press(googleButton());
    expect(googleButton()).toBeDisabled();
    await user.press(googleButton());

    expect(mockSignInWithGoogle).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve());
    expect(googleButton()).toBeEnabled();
  });

  it('shows a failure as an alert', async () => {
    mockGoogleAvailable = true;
    mockSignInWithGoogle.mockRejectedValue(new AuthProblem('googleFailed'));
    const user = await renderSignIn();

    await user.press(googleButton());

    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't log in with Google. Please try again, or use email instead.");
    // There is no field on this step, so nothing shakes.
    expect(mockShake).not.toHaveBeenCalled();
  });

  it('hands back to the gate once Google has signed in', async () => {
    mockGoogleAvailable = true;
    mockSignInWithGoogle.mockImplementation(async () => mockSignIn('user-g'));
    const user = await renderSignIn();

    await user.press(googleButton());

    expect(screen.getByText('redirected to /')).toBeOnTheScreen();
  });

  it('goes to the email step with "Use email instead" and back with "Use Google instead"', async () => {
    mockGoogleAvailable = true;
    mockSignInWithGoogle.mockRejectedValue(new Error('Some failure.'));
    const user = await renderSignIn();
    await user.press(googleButton());

    await user.press(screen.getByRole('button', { name: 'Use email instead' }));
    expect(screen.getByLabelText('Email address')).toHaveProp('autoFocus', true);
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Use Google instead' }));
    expect(googleButton()).toBeOnTheScreen();
    expect(screen.queryByLabelText('Email address')).not.toBeOnTheScreen();
  });

  it('still returns to the email step from the code step with "Use a different email"', async () => {
    mockGoogleAvailable = true;
    const user = await renderSignIn();
    await user.press(screen.getByRole('button', { name: 'Use email instead' }));
    await reachCodeStep(user);

    await user.press(screen.getByRole('button', { name: 'Use a different email' }));

    expect(screen.getByLabelText('Email address')).toBeOnTheScreen();
  });
});

// Under Android edge-to-edge the keyboard covers the bottom of the window, which used to hide
// "Send code" and "Sign in" (final review I1). The screen now shrinks above the keyboard.
describe('sign-in: keyboard', () => {
  onAndroid();

  const aware = () => screen.getByTestId('sign-in-keyboard');
  const height = () => StyleSheet.flatten(aware().props.style).height;
  const content = () => StyleSheet.flatten(screen.getByTestId('sign-in-scroll').props.contentContainerStyle);

  it('keeps "Send code" above the keyboard, and stops centring while the keyboard is open', async () => {
    await renderSignIn();
    expect(content().justifyContent).toBe('center');
    await keyboard.layout(aware(), 800);

    await keyboard.show(300, 800);

    expect(height()).toBe(500);
    expect(within(aware()).getByRole('button', { name: 'Send code' })).toBeOnTheScreen();
    expect(within(aware()).getByLabelText('Email address')).toBeOnTheScreen();
    expect(content().justifyContent).toBe('flex-start');

    await keyboard.hide();
    expect(height()).toBeUndefined();
    expect(content().justifyContent).toBe('center');
  });

  it('keeps "Sign in" and the code field above the keyboard on the code step', async () => {
    const user = await renderSignIn();
    await reachCodeStep(user);
    await keyboard.layout(aware(), 800);

    await keyboard.show(320, 800);

    expect(height()).toBe(480);
    expect(within(aware()).getByRole('button', { name: 'Log in' })).toBeOnTheScreen();
    expect(within(aware()).getByLabelText('Code from your email')).toBeOnTheScreen();
    expect(content().justifyContent).toBe('flex-start');
  });
});
