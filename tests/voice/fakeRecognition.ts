// A pretend expo-speech-recognition, connected for every test in jest.setup.js (the real one needs
// its native module). A test changes what it does, and plays the recogniser's events, through the
// exports below. This file imports nothing from the app.

type Listener = (event: any) => void;

const listeners = new Map<string, Set<Listener>>();

export const recognition = {
  available: false,
  permission: true,
  started: [] as Record<string, unknown>[],
  stopped: 0,
  aborted: 0,
};

export function resetRecognition(): void {
  listeners.clear();
  recognition.available = false;
  recognition.permission = true;
  recognition.started = [];
  recognition.stopped = 0;
  recognition.aborted = 0;
}

/** Play one event from the recogniser to everyone listening for it. */
export function emit(event: 'start' | 'result' | 'end' | 'error', payload: unknown = {}): void {
  for (const listener of [...(listeners.get(event) ?? [])]) listener(payload);
}

/** A partial or final result with this text. */
export const heard = (transcript: string, isFinal = false) => emit('result', { isFinal, results: [{ transcript, confidence: 0.9, segments: [] }] });

export function listenerCount(event: string): number {
  return listeners.get(event)?.size ?? 0;
}

export const recognitionMock = {
  ExpoSpeechRecognitionModule: {
    isRecognitionAvailable: () => recognition.available,
    requestPermissionsAsync: async () => ({ granted: recognition.permission, status: recognition.permission ? 'granted' : 'denied' }),
    start: (options: Record<string, unknown>) => {
      recognition.started.push(options);
    },
    stop: () => {
      recognition.stopped++;
    },
    abort: () => {
      recognition.aborted++;
    },
    addListener: (event: string, listener: Listener) => {
      const set = listeners.get(event) ?? new Set<Listener>();
      set.add(listener);
      listeners.set(event, set);
      return { remove: () => set.delete(listener) };
    },
  },
};
