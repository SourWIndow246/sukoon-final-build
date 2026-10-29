// app/index.tsx is the start-up gate: it waits for the facts, then redirects by gateRoute.

import { render, screen, waitFor } from '@testing-library/react-native';

import Index from '../../app/index';
import { ThemeProvider } from '../../src/theme/ThemeProvider';

jest.mock('expo-router', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  return { Redirect: ({ href }: { href: string }) => <MockText>{`redirected to ${href}`}</MockText> };
});

const mockUseSession = jest.fn();
jest.mock('../../src/auth/SessionProvider', () => ({ useSession: () => mockUseSession() }));

const mockHasConsented = jest.fn();
jest.mock('../../src/auth/consent', () => ({ hasConsented: () => mockHasConsented() }));

async function renderIndex() {
  await render(
    <ThemeProvider>
      <Index />
    </ThemeProvider>,
  );
}

function session(overrides: { userId?: string | null; loading?: boolean }) {
  mockUseSession.mockReturnValue({ userId: null, loading: false, ...overrides });
}

beforeEach(() => {
  mockUseSession.mockReset();
  mockHasConsented.mockReset();
});

describe('start-up gate', () => {
  it('goes to the disclaimer on a fresh install', async () => {
    session({});
    mockHasConsented.mockResolvedValue(false);
    await renderIndex();

    await waitFor(() => expect(screen.getByText('redirected to /consent')).toBeOnTheScreen());
  });

  it('goes to sign-in once the disclaimer is agreed and nobody is signed in', async () => {
    session({});
    mockHasConsented.mockResolvedValue(true);
    await renderIndex();

    await waitFor(() => expect(screen.getByText('redirected to /sign-in')).toBeOnTheScreen());
  });

  it('opens the family screen for a signed-in user who has agreed', async () => {
    session({ userId: 'user-1' });
    mockHasConsented.mockResolvedValue(true);
    await renderIndex();

    await waitFor(() => expect(screen.getByText('redirected to /(tabs)/family')).toBeOnTheScreen());
  });

  it('decides nothing while the saved session is still being looked up', async () => {
    session({ loading: true });
    mockHasConsented.mockResolvedValue(true);
    await renderIndex();

    expect(screen.queryByText(/redirected to/)).not.toBeOnTheScreen();
  });

  it('decides nothing until it knows whether the disclaimer was agreed', async () => {
    session({});
    mockHasConsented.mockReturnValue(new Promise(() => undefined)); // still reading
    await renderIndex();

    expect(screen.queryByText(/redirected to/)).not.toBeOnTheScreen();
  });
});
