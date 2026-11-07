// The disclaimer screen: the exact words, one big button, and "I understand" records consent
// and hands control back to the start-up gate.

import { render, screen, userEvent, within } from '@testing-library/react-native';

import Consent from '../../app/consent';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace }) }));

const mockStore = new Map<string, string>();
let mockWritesFail = false;
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (name: string) => mockStore.get(name) ?? null),
  setItemAsync: jest.fn(async (name: string, value: string) => {
    if (mockWritesFail) throw new Error('Keystore unavailable');
    mockStore.set(name, value);
  }),
}));

async function renderConsent() {
  await render(
    <ThemeProvider>
      <Consent />
    </ThemeProvider>,
  );
}

beforeEach(() => {
  mockReplace.mockReset();
  mockStore.clear();
  mockWritesFail = false;
});

describe('consent screen', () => {
  it('shows the exact disclaimer in a popup the person must answer', async () => {
    await renderConsent();

    const popup = screen.getByTestId('consent-popup');
    expect(popup.props.accessibilityViewIsModal).toBe(true);
    expect(within(popup).getByRole('button', { name: 'I understand' })).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Sukoon is not a medical device and does not give diagnoses. Always consult a qualified doctor. In an emergency call 112.',
      ),
    ).toBeOnTheScreen();
  });

  it('offers one big "I understand" button and nothing else to press', async () => {
    await renderConsent();

    const buttons = screen.getAllByRole('button');
    expect(buttons).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'I understand' })).toHaveStyle({ minHeight: tokens.touch });
  });

  it('records consent and goes back to the gate when the button is pressed', async () => {
    const user = userEvent.setup();
    await renderConsent();

    await user.press(screen.getByRole('button', { name: 'I understand' }));

    expect(Date.parse(mockStore.get('consentAt') as string)).not.toBeNaN();
    expect(mockReplace).toHaveBeenCalledWith('/');
  });

  it('says so, and stays put, when consent cannot be saved', async () => {
    mockWritesFail = true;
    const user = userEvent.setup();
    await renderConsent();

    await user.press(screen.getByRole('button', { name: 'I understand' }));

    expect(screen.getByText("Couldn't save that. Please try again.")).toBeOnTheScreen();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
