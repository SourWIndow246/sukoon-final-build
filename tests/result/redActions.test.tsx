// Call 112 and the nearest emergency department, wherever they are shown: they answer every tap, and what to
// do by hand when the phone refuses stays on the page.

import type { ReactElement } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { callEmergency, nearestEmergency } from '../../src/actions/emergency';
import type { Lang } from '../../src/domain/types';
import { CallButton, EmergencyCall, NearestButton, RedActions } from '../../src/result/RedActions';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';

jest.mock('../../src/actions/emergency', () => ({ callEmergency: jest.fn(), nearestEmergency: jest.fn() }));

const show = (ui: ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);

beforeEach(() => {
  jest.mocked(callEmergency).mockReset().mockResolvedValue(true);
  jest.mocked(nearestEmergency).mockReset().mockResolvedValue(true);
});

describe('Call 112', () => {
  it('is the big red button, at least 64 dp tall, with the whole label as its name', async () => {
    await show(<CallButton />);
    const style = StyleSheet.flatten(screen.getByRole('button', { name: 'Call 112' }).props.style);
    expect(style.backgroundColor).toBe(tokens.color.dark.danger);
    expect(style.minHeight).toBeGreaterThanOrEqual(64);
  });

  it('answers every tap, with no guard against a double tap', async () => {
    await show(<CallButton />);
    await fireEvent.press(screen.getByTestId('red-call'));
    await fireEvent.press(screen.getByTestId('red-call'));
    expect(callEmergency).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['English', 'Please dial 112 on your phone.'],
    ['Hindi', 'कृपया अपने फ़ोन से 112 डायल करें।'],
    ['Hinglish', 'Kripya apne phone se 112 dial karein.'],
  ] as [Lang, string][])('keeps the number to dial on the page when the dialler will not open, in %s', async (lang, words) => {
    jest.useFakeTimers();
    jest.mocked(callEmergency).mockResolvedValue(false);
    await show(<CallButton lang={lang} />);

    await fireEvent.press(screen.getByTestId('red-call'));
    expect(screen.getByText(words)).toBeOnTheScreen();
    expect(screen.getByTestId('call-failed').props.accessibilityLiveRegion).toBe('assertive');

    await act(async () => jest.advanceTimersByTime(10 * 60_000));
    expect(screen.getByText(words)).toBeOnTheScreen();
    jest.useRealTimers();
  });

  it('takes the words away once a later try works', async () => {
    jest.mocked(callEmergency).mockResolvedValueOnce(false);
    await show(<CallButton />);
    await fireEvent.press(screen.getByTestId('red-call'));
    expect(screen.getByTestId('call-failed')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('red-call'));
    expect(screen.queryByTestId('call-failed')).not.toBeOnTheScreen();
  });
});

describe('the nearest emergency department', () => {
  it('keeps what to search for on the page when Maps will not open', async () => {
    jest.mocked(nearestEmergency).mockResolvedValue(false);
    await show(<NearestButton />);
    await fireEvent.press(screen.getByTestId('red-nearest'));
    expect(screen.getByText('Please open Maps and search for the nearest hospital.')).toBeOnTheScreen();
  });

  it('comes after Call 112 when both are shown together', async () => {
    await show(<RedActions />);
    expect(screen.getAllByRole('button').map((button) => button.props.testID)).toEqual(['red-call', 'red-nearest']);
  });
});

describe('the quiet way to 112 on a screen that has gone wrong', () => {
  it('opens the dialler, and says to dial by hand when it cannot', async () => {
    jest.mocked(callEmergency).mockResolvedValue(false);
    await show(<EmergencyCall lang="Hinglish" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Emergency mein 112 par call karein' }));
    expect(callEmergency).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Kripya apne phone se 112 dial karein.')).toBeOnTheScreen();
  });
});
