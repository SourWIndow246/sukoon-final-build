import { Component, type ReactNode } from 'react';
import { Text } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';

import type { Db, OpenDb } from '../../src/db/Db';
import { DbProvider, useAccountId, useDb } from '../../src/db/DbProvider';

jest.mock('../../src/db/open', () => ({ openDb: jest.fn() }));
const mockOpenDb = jest.requireMock('../../src/db/open').openDb as jest.Mock;

function fakeDb(): OpenDb {
  return {
    run: jest.fn(),
    all: jest.fn(),
    first: jest.fn(),
    tx: jest.fn(),
    close: jest.fn().mockResolvedValue(undefined),
  };
}

/** A promise the test settles by hand, to play out "still opening" and "just opened". */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Shows what useDb() gave it. */
function Probe({ onDb }: { onDb?: (db: Db) => void }) {
  const db = useDb();
  onDb?.(db);
  return <Text>database ready</Text>;
}

class Boundary extends Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null as string | null };
  static getDerivedStateFromError(error: Error) {
    return { message: error.message };
  }
  render() {
    return this.state.message === null ? this.props.children : <Text>{`failed: ${this.state.message}`}</Text>;
  }
}

beforeEach(() => {
  mockOpenDb.mockReset();
  // React reports an error that reaches a boundary; that is expected in the tests below.
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('DbProvider', () => {
  it('shows nothing while the database opens, then the children with that database', async () => {
    const db = fakeDb();
    const opening = deferred<OpenDb>();
    mockOpenDb.mockReturnValue(opening.promise);
    const onDb = jest.fn();

    await render(
      <DbProvider userId="user-1">
        <Probe onDb={onDb} />
      </DbProvider>,
    );
    expect(screen.queryByText('database ready')).toBeNull();
    expect(mockOpenDb).toHaveBeenCalledWith('user-1');

    await act(async () => opening.resolve(db));

    expect(screen.getByText('database ready')).toBeTruthy();
    expect(onDb).toHaveBeenLastCalledWith(db);
  });

  it('closes the database when it goes away', async () => {
    const db = fakeDb();
    mockOpenDb.mockResolvedValue(db);
    const view = await render(
      <DbProvider userId="user-1">
        <Probe />
      </DbProvider>,
    );
    await screen.findByText('database ready');
    expect(db.close).not.toHaveBeenCalled();

    await view.unmount();

    expect(db.close).toHaveBeenCalledTimes(1);
  });

  it('closes a database that finishes opening after the screen has already left', async () => {
    const db = fakeDb();
    const opening = deferred<OpenDb>();
    mockOpenDb.mockReturnValue(opening.promise);
    const view = await render(
      <DbProvider userId="user-1">
        <Probe />
      </DbProvider>,
    );

    await view.unmount();
    expect(db.close).not.toHaveBeenCalled();
    await act(async () => opening.resolve(db));

    expect(db.close).toHaveBeenCalledTimes(1);
  });

  it('switches to the new account: closes the old database and waits for the new one', async () => {
    const first = fakeDb();
    const second = fakeDb();
    const secondOpening = deferred<OpenDb>();
    mockOpenDb.mockResolvedValueOnce(first).mockReturnValueOnce(secondOpening.promise);
    const onDb = jest.fn();
    const tree = (userId: string) => (
      <DbProvider userId={userId}>
        <Probe onDb={onDb} />
      </DbProvider>
    );
    const view = await render(tree('user-1'));
    await screen.findByText('database ready');
    expect(onDb).toHaveBeenLastCalledWith(first);

    onDb.mockClear();

    await view.rerender(tree('user-2'));

    expect(first.close).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('database ready')).toBeNull();
    expect(onDb).not.toHaveBeenCalled(); // not even for one render does user-2 get user-1's database

    await act(async () => secondOpening.resolve(second));
    expect(screen.getByText('database ready')).toBeTruthy();
    expect(onDb).toHaveBeenLastCalledWith(second);
  });

  it('while signed out, renders the children without opening anything, and useDb throws', async () => {
    await render(
      <DbProvider userId={null}>
        <Text>sign in</Text>
      </DbProvider>,
    );
    expect(screen.getByText('sign in')).toBeTruthy();
    expect(mockOpenDb).not.toHaveBeenCalled();

    await render(
      <Boundary>
        <DbProvider userId={null}>
          <Probe />
        </DbProvider>
      </Boundary>,
    );
    expect(screen.getByText(/failed: useDb\(\) needs a signed-in user/)).toBeTruthy();
  });

  it('tells the children whose database it is, and throws for that too while signed out', async () => {
    mockOpenDb.mockResolvedValue(fakeDb());
    function Who() {
      return <Text>{`account ${useAccountId()}`}</Text>;
    }
    await render(
      <DbProvider userId="user-1">
        <Who />
      </DbProvider>,
    );
    expect(await screen.findByText('account user-1')).toBeTruthy();

    await render(
      <Boundary>
        <DbProvider userId={null}>
          <Who />
        </DbProvider>
      </Boundary>,
    );
    expect(screen.getByText(/failed: useAccountId\(\) needs a signed-in user/)).toBeTruthy();
  });

  it('hands an open failure to the nearest error boundary', async () => {
    mockOpenDb.mockRejectedValue(new Error('disk full'));

    await render(
      <Boundary>
        <DbProvider userId="user-1">
          <Probe />
        </DbProvider>
      </Boundary>,
    );

    expect(await screen.findByText('failed: disk full')).toBeTruthy();
  });
});
