// The only thing the repositories know about the database. The app backs it with
// encrypted expo-sqlite (open.ts); the tests back it with Node's built-in SQLite.

export interface Db {
  /** Run one statement that returns no rows. */
  run(sql: string, args?: unknown[]): Promise<void>;
  /** Run a query and return every row. */
  all<T>(sql: string, args?: unknown[]): Promise<T[]>;
  /** Run a query and return the first row, or null when there is none. */
  first<T>(sql: string, args?: unknown[]): Promise<T | null>;
  /**
   * Run `fn` as one transaction: everything it does is kept if it finishes, and undone
   * if it throws. `fn` runs its statements on this same `Db`. Transactions started while
   * another is running wait their turn. They must not nest: a `tx` called from inside
   * another `tx`'s `fn` would wait for it forever.
   */
  tx(fn: () => Promise<void>): Promise<void>;
}

/** A `Db` that can be closed. Only whoever opened it closes it; screens never do. */
export interface OpenDb extends Db {
  close(): Promise<void>;
}
