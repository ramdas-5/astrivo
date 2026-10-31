import type { Database } from '@astrivo/database';

/** The shared query surface used by services, whether a database or a transaction. */
export type Executor = Database;

export function asExecutor(tx: unknown): Executor {
  return tx as Executor;
}
