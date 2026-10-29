// The sign-in screen: email, then the 6-digit code. Errors appear in plain words beside the
// field they belong to. The session is replaced by a stand-in; the real one is tested elsewhere.

import { act, render, screen, userEvent } from '@testing-library/react-native';

import SignIn from '../../app/sign-in';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';

jest.mock('expo-router', () => {
  const { Text } = jest.requireActual('react-native');
  return { Redirect: ({ href }: { href: string }) => <Text>{`redirected to ${href}`}</Text> };
});

// A stand-in session whose user can change while the screen is showing, and re-renders the
// screen when it does, as the real provider's state would.
let mockUserId: string | null = null;
const mockListeners = new Set<() => void>();
const mockSendCode = jest.fn();
const mockVerify = jest.fn();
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

async function renderSignIn() {
  const user = userEvent.setup();
  await render(
    <ThemeProvider>
      <SignIn />
    </ThemeProvider>,
  );
  return user;
}

/** Type an email and press "Send code", leaving the screen on the code step. */
async function reachCodeStep(user: Awaited<ReturnType<typeof renderSignIn>>, email = '  Papa@Home.In ') {
  await user.type(screen.getByLabelText('Email address'), email);
  await user.press(screen.getByRole('button', { name: 'Send code' }));
}

beforeEach(() => {
  mockUserId = null;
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
  it('starts with an email field and a "Send code" button that cannot be pressed yet', async () => {
    await renderSignIn();

    expect(screen.getByLabelText('Email address')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Send code' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Send code' })).toHaveStyle({ minHeight: tokens.touch });
  });

  it('stays disabled for something that is not an email and enables for one that is', async () => {
    const user = await renderSignIn();

    await user.type(screen.getByLabelText('Email address'), 'papa@home');
    expect(screen.getByRole('button', { name: 'Send code' })).toBeDisabled();

    await user.type(screen.getByLabelText('Email address'), '.in');
    expect(screen.getByRole('button', { name: 'Send code' })).toBeEnabled();
  });

  it('asks for the code with the email as typed and moves on to the code step', async () => {
    const user = await renderSignIn();

    await reachCodeStep(user);

    expect(mockSendCode).toHaveBeenCalledWith('  Papa@Home.In ');
    expect(screen.getByText(/papa@home\.in/)).toBeOnTheScreen();
    expect(screen.getByLabelText('6-digit code')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Email address')).not.toBeOnTheScreen();
  });

  it('shows what went wrong beside the field, and stays on the email step', async () => {
    mockSendCode.mockRejectedValue(new Error("Couldn't reach the server. Check your internet and try again."));
    const user = await renderSignIn();

    await reachCodeStep(user);

    expect(screen.getByText("Couldn't reach the server. Check your internet and try again.")).toBeOnTheScreen();
    expect(screen.getByLabelText('Email address')).toBeOnTheScreen();
  });

  it('clears the error as soon as the email is edited', async () => {
    mockSendCode.mockRejectedValue(new Error('Too many tries. Please wait a minute, then try again.'));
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
    await user.press(screen.getByRole('button', { name: 'Send code' }));

    expect(mockSendCode).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve());
  });
});

describe('sign-in: code step', () => {
  it('shows six boxes and cannot sign in until all six digits are in', async () => {
    const user = await renderSignIn();
    await reachCodeStep(user);

    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled();
    await user.type(screen.getByLabelText('6-digit code'), '12345');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled();
    await user.type(screen.getByLabelText('6-digit code'), '6');
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });

  it('keeps only digits, at most six, whatever is typed or pasted', async () => {
    const user = await renderSignIn();
    await reachCodeStep(user);

    await user.type(screen.getByLabelText('6-digit code'), '12 34a56789');

    expect(screen.getByLabelText('6-digit code')).toHaveProp('value', '123456');
  });

  it('signs in with the code and the email, then hands back to the gate once the session says so', async () => {
    mockVerify.mockImplementation(async () => mockSignIn('user-1')); // as the real session does on a good code
    const user = await renderSignIn();
    await reachCodeStep(user);

    await user.type(screen.getByLabelText('6-digit code'), '123456');
    await user.press(screen.getByRole('button', { name: 'Sign in' }));

    expect(mockVerify).toHaveBeenCalledWith('  Papa@Home.In ', '123456');
    expect(screen.getByText('redirected to /')).toBeOnTheScreen();
  });

  it('shows a wrong code beside the boxes, keeps the digits and does not leave', async () => {
    mockVerify.mockRejectedValue(new Error("That code didn't work. Check it, or ask for a new one."));
    const user = await renderSignIn();
    await reachCodeStep(user);

    await user.type(screen.getByLabelText('6-digit code'), '123456');
    await user.press(screen.getByRole('button', { name: 'Sign in' }));

    expect(screen.getByText("That code didn't work. Check it, or ask for a new one.")).toBeOnTheScreen();
    expect(screen.getByLabelText('6-digit code')).toHaveProp('value', '123456');
    expect(screen.queryByText(/redirected to/)).not.toBeOnTheScreen();
  });

  it('can send a new code and says it did', async () => {
    const user = await renderSignIn();
    await reachCodeStep(user);
    mockSendCode.mockClear();

    await user.press(screen.getByRole('button', { name: 'Send a new code' }));

    expect(mockSendCode).toHaveBeenCalledWith('  Papa@Home.In ');
    expect(screen.getByText('We sent you a new code.')).toBeOnTheScreen();
  });

  it('goes back to the email step, keeping the email, to fix a typo', async () => {
    const user = await renderSignIn();
    await reachCodeStep(user);

    await user.press(screen.getByRole('button', { name: 'Use a different email' }));

    expect(screen.getByLabelText('Email address')).toHaveProp('value', '  Papa@Home.In ');
    expect(screen.queryByLabelText('6-digit code')).not.toBeOnTheScreen();
  });
});
