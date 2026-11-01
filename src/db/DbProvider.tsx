// Opens the signed-in account's database and shares it with every screen below.

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import type { Db, OpenDb } from './Db';
import { openDb } from './open';

/** The open database and whose it is. */
const DbContext = createContext<{ db: Db; userId: string } | null>(null);

type DbProviderProps = {
  /** The signed-in account's id, or null when nobody is signed in. */
  userId: string | null;
  children: ReactNode;
};

/**
 * Opens `sukoon-<userId>.db` while a user is signed in and closes it on sign-out or when
 * the user changes. Signed out, the children still render (the sign-in screens need no
 * database) but `useDb()` throws. While the database is opening, nothing renders.
 * If it cannot be opened the error is thrown during render, for an error boundary.
 */
export function DbProvider({ userId, children }: DbProviderProps) {
  const [opened, setOpened] = useState<{ userId: string; db: OpenDb } | null>(null);
  const [failure, setFailure] = useState<Error | null>(null);

  useEffect(() => {
    if (userId === null) return;
    let cancelled = false;
    let db: OpenDb | undefined;

    openDb(userId).then(
      (result) => {
        if (cancelled) {
          void result.close(); // the account changed or the screen left while it was opening
          return;
        }
        db = result;
        setFailure(null);
        setOpened({ userId, db: result });
      },
      (error: unknown) => {
        if (!cancelled) setFailure(error instanceof Error ? error : new Error(String(error)));
      },
    );

    return () => {
      cancelled = true;
      setOpened(null);
      void db?.close();
    };
  }, [userId]);

  if (failure) throw failure;
  if (userId === null) return <DbContext.Provider value={null}>{children}</DbContext.Provider>;
  // `opened` can still hold the previous account's database for one render after a change.
  if (opened?.userId !== userId) return null;
  return <DbContext.Provider value={{ db: opened.db, userId }}>{children}</DbContext.Provider>;
}

/** The signed-in account's database. Only call this below sign-in. */
export function useDb(): Db {
  return useOpenAccount('useDb()').db;
}

/** The id of the signed-in account whose database this is, for anything else kept per account. */
export function useAccountId(): string {
  return useOpenAccount('useAccountId()').userId;
}

function useOpenAccount(caller: string): { db: Db; userId: string } {
  const account = useContext(DbContext);
  if (!account) {
    throw new Error(`${caller} needs a signed-in user: use it below <DbProvider userId={...}> once signed in.`);
  }
  return account;
}
