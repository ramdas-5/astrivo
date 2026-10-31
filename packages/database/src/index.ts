import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export * from './schema';

export type Database = NodePgDatabase<typeof schema>;

const DEFAULT_URL = 'postgresql://astrivo:local_only@127.0.0.1:5432/astrivo';

export function databaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  return url && url.length > 0 ? url : DEFAULT_URL;
}

const globalForDb = globalThis as unknown as {
  __astrivoPool?: Pool;
  __astrivoDb?: Database;
};

export function createPool(connectionString = databaseUrl()): Pool {
  return new Pool({
    connectionString,
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
}

/**
 * Shared server-side database handle. Only trusted server code (route
 * handlers, the realtime gateway, scripts) may import this module.
 */
export function getDb(): Database {
  if (!globalForDb.__astrivoDb) {
    const pool = createPool();
    globalForDb.__astrivoPool = pool;
    globalForDb.__astrivoDb = drizzle(pool, { schema });
  }
  return globalForDb.__astrivoDb;
}

export function getPool(): Pool {
  getDb();
  return globalForDb.__astrivoPool as Pool;
}

export async function closeDb(): Promise<void> {
  if (globalForDb.__astrivoPool) {
    await globalForDb.__astrivoPool.end();
    globalForDb.__astrivoPool = undefined;
    globalForDb.__astrivoDb = undefined;
  }
}
