// useFocusLoad: read something when a screen comes into view, again every time it comes back,
// and never let a slow answer land on a screen the person has already left. Run under real
// expo-router navigation, because "focus" and "blur" only mean something inside a navigator.

import { Text as NativeText } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { act, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';

import { useFocusLoad, type FocusLoad } from '../../src/ui/useFocusLoad';

/** A promise the test settles by hand, to decide when an answer arrives. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

// What the screen under test got from the hook on its latest render.
let latest: FocusLoad<string>;
let loader: jest.Mock<Promise<string>, [string]>;

function Probe() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const result = useFocusLoad(() => loader(id ?? ''), [id]);
  latest = result;
  return <NativeText>{result.data ?? 'nothing yet'}</NativeText>;
}

function Other() {
  return <NativeText>Other screen</NativeText>;
}

function Layout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}

function renderProbe(initialUrl = '/') {
  return renderRouter({ _layout: Layout, index: Probe, other: Other }, { initialUrl });
}

async function leave() {
  await act(async () => router.push('/other'));
  await screen.findByText('Other screen');
}

async function comeBack() {
  await act(async () => router.back());
}

beforeEach(() => {
  loader = jest.fn<Promise<string>, [string]>();
});

describe('useFocusLoad: first read', () => {
  it('is loading with nothing yet, then hands over what was read', async () => {
    const pending = deferred<string>();
    loader.mockReturnValue(pending.promise);
    await renderProbe();

    expect(latest).toMatchObject({ data: null, error: false, loading: true });

    await act(async () => pending.resolve('first'));

    expect(await screen.findByText('first')).toBeOnTheScreen();
    expect(latest).toMatchObject({ data: 'first', error: false, loading: false });
  });

  it('reports an error, with no data, when the first read fails', async () => {
    loader.mockRejectedValue(new Error('disk'));
    await renderProbe();

    await screen.findByText('nothing yet');
    expect(latest).toMatchObject({ data: null, error: true, loading: false });
  });

  it('treats a loader that throws before it returns a promise as a failed read', async () => {
    loader.mockImplementation(() => {
      throw new Error('broken');
    });
    await renderProbe();

    await screen.findByText('nothing yet');
    expect(latest).toMatchObject({ data: null, error: true, loading: false });
  });
});

describe('useFocusLoad: coming back into view', () => {
  it('reads again each time the screen is shown, so what changed elsewhere appears', async () => {
    loader.mockResolvedValueOnce('before').mockResolvedValueOnce('after');
    await renderProbe();
    await screen.findByText('before');

    await leave();
    expect(loader).toHaveBeenCalledTimes(1);
    await comeBack();

    expect(await screen.findByText('after')).toBeOnTheScreen();
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('keeps the last good data and says so when a later read fails', async () => {
    loader.mockResolvedValueOnce('good').mockRejectedValueOnce(new Error('disk'));
    await renderProbe();
    await screen.findByText('good');

    await leave();
    await comeBack();

    await act(async () => undefined);
    expect(latest).toMatchObject({ data: 'good', error: true, loading: false });
    expect(screen.getByText('good')).toBeOnTheScreen();
  });

  it('clears the error once a later read works', async () => {
    loader
      .mockResolvedValueOnce('good')
      .mockRejectedValueOnce(new Error('disk'))
      .mockResolvedValueOnce('better');
    await renderProbe();
    await screen.findByText('good');
    await leave();
    await comeBack();
    await act(async () => undefined);
    expect(latest.error).toBe(true);

    await leave();
    await comeBack();

    expect(await screen.findByText('better')).toBeOnTheScreen();
    expect(latest).toMatchObject({ data: 'better', error: false, loading: false });
  });
});

describe('useFocusLoad: answers that come too late', () => {
  it('ignores an answer that arrives after the screen has lost focus', async () => {
    const slow = deferred<string>();
    loader.mockReturnValueOnce(slow.promise);
    await renderProbe();
    await leave();

    await act(async () => slow.resolve('too late'));

    expect(latest.data).toBeNull();
    expect(screen.queryByText('too late')).not.toBeOnTheScreen();
  });

  it('ignores a failure that arrives after the screen has lost focus', async () => {
    loader.mockResolvedValueOnce('good');
    await renderProbe();
    await screen.findByText('good');
    const slow = deferred<string>();
    loader.mockReturnValueOnce(slow.promise);
    await leave();
    await comeBack();
    await leave();

    await act(async () => slow.reject(new Error('late failure')));

    expect(latest.error).toBe(false);
  });

  it('ignores an answer that arrives after the screen is gone, without complaint', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const slow = deferred<string>();
    loader.mockReturnValueOnce(slow.promise);
    const view = await renderProbe();

    await view.unmount();
    await act(async () => slow.resolve('nobody is looking'));

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('lets only the newest read win when an older one finishes last', async () => {
    const older = deferred<string>();
    const newer = deferred<string>();
    loader.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise);
    await renderProbe();

    await act(async () => latest.reload());
    await act(async () => newer.resolve('newer'));
    await act(async () => older.resolve('older'));

    expect(latest.data).toBe('newer');
    expect(screen.getByText('newer')).toBeOnTheScreen();
  });
});

describe('useFocusLoad: reload and dependencies', () => {
  it('reload reads again at once, shows loading while it runs, and keeps the data meanwhile', async () => {
    loader.mockResolvedValueOnce('one');
    await renderProbe();
    await screen.findByText('one');
    const next = deferred<string>();
    loader.mockReturnValueOnce(next.promise);

    await act(async () => latest.reload());

    expect(latest).toMatchObject({ data: 'one', loading: true });
    await act(async () => next.resolve('two'));
    expect(await screen.findByText('two')).toBeOnTheScreen();
    expect(latest.loading).toBe(false);
  });

  it('reload after a failed first read tries again and recovers', async () => {
    loader.mockRejectedValueOnce(new Error('disk')).mockResolvedValueOnce('recovered');
    await renderProbe();
    await screen.findByText('nothing yet');
    expect(latest.error).toBe(true);

    await act(async () => latest.reload());

    expect(await screen.findByText('recovered')).toBeOnTheScreen();
    expect(latest).toMatchObject({ data: 'recovered', error: false, loading: false });
  });

  it('keeps showing the error while a retry is still running, so the page does not flicker', async () => {
    loader.mockRejectedValueOnce(new Error('disk'));
    await renderProbe();
    await screen.findByText('nothing yet');
    const retry = deferred<string>();
    loader.mockReturnValueOnce(retry.promise);

    await act(async () => latest.reload());

    expect(latest).toMatchObject({ data: null, error: true, loading: true });
    await act(async () => retry.resolve('ok'));
  });

  it('reads again when a dependency changes', async () => {
    loader.mockImplementation(async (id) => `person ${id}`);
    await renderProbe('/?id=a');
    await screen.findByText('person a');

    await act(async () => router.setParams({ id: 'b' }));

    expect(await screen.findByText('person b')).toBeOnTheScreen();
    expect(loader).toHaveBeenLastCalledWith('b');
  });
});
