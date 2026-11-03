/** @jest-environment node */
// Reading a message aloud with the phone's own text-to-speech. The native module is replaced, so
// the test sees exactly what would be spoken, in which voice.

import * as Speech from 'expo-speech';

import { speak, stopSpeaking, voiceFor } from '../../src/voice/speech';

jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(async () => undefined),
  getAvailableVoicesAsync: jest.fn(async () => []),
}));

const mocked = jest.mocked(Speech);

beforeEach(() => {
  jest.clearAllMocks();
  mocked.getAvailableVoicesAsync.mockResolvedValue([]);
});

describe('voiceFor', () => {
  it('reads Devanagari with a Hindi voice', () => {
    expect(voiceFor('क्या उन्हें बुखार है?')).toBe('hi-IN');
  });

  it('reads Latin letters, English or Hinglish, with an Indian English voice', () => {
    expect(voiceFor('Kya unhe bukhar hai?')).toBe('en-IN');
    expect(voiceFor('Does she have a fever?')).toBe('en-IN');
  });

  it('uses Hindi when any Devanagari is in the message', () => {
    expect(voiceFor('Call 112 — तुरंत')).toBe('hi-IN');
  });

  it('does not trip over an emoji or a link', () => {
    expect(voiceFor('🙏 www.example.com')).toBe('en-IN');
  });
});

describe('speak', () => {
  it('stops anything still being read, then reads the text in its voice', async () => {
    const onDone = jest.fn();
    await expect(speak('Kya bukhar hai?', onDone)).resolves.toBe('ok');

    expect(mocked.stop).toHaveBeenCalled();
    expect(mocked.speak).toHaveBeenCalledWith(
      'Kya bukhar hai?',
      expect.objectContaining({ language: 'en-IN', onDone, onStopped: onDone }),
    );
    expect(mocked.stop.mock.invocationCallOrder[0]).toBeLessThan(mocked.speak.mock.invocationCallOrder[0]);
  });

  it('says there is no voice, and reads nothing, when the phone lists voices but none for the language', async () => {
    mocked.getAvailableVoicesAsync.mockResolvedValue([
      { identifier: 'en', name: 'English', quality: 'Default', language: 'en-IN' },
    ] as Speech.Voice[]);

    await expect(speak('नमस्ते')).resolves.toBe('no-voice');
    expect(mocked.speak).not.toHaveBeenCalled();
  });

  it('still reads when the phone does not say which voices it has', async () => {
    await expect(speak('नमस्ते')).resolves.toBe('ok');
    expect(mocked.speak).toHaveBeenCalledWith('नमस्ते', expect.objectContaining({ language: 'hi-IN' }));
  });

  it('accepts a voice listed with an underscore', async () => {
    mocked.getAvailableVoicesAsync.mockResolvedValue([
      { identifier: 'hi', name: 'Hindi', quality: 'Default', language: 'hi_IN' },
    ] as Speech.Voice[]);
    await expect(speak('नमस्ते')).resolves.toBe('ok');
  });

  it('never throws when the speech service fails', async () => {
    mocked.speak.mockImplementation(() => {
      throw new Error('no engine');
    });
    await expect(speak('Hello')).resolves.toBe('failed');
  });
});

describe('stopSpeaking', () => {
  it('stops the speech service and never throws', () => {
    mocked.stop.mockRejectedValueOnce(new Error('gone'));
    expect(() => stopSpeaking()).not.toThrow();
    expect(mocked.stop).toHaveBeenCalled();
  });
});
