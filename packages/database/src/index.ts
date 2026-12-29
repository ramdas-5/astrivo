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
    // Keep pooled TLS connections warm. Against a remote database (e.g. Neon)
    // a 30s idle close made almost every page navigation pay a fresh TLS +
    // SCRAM handshake; TCP keepalive stops NAT/pooler idle drops too.
    idleTimeoutMillis: Number(process.env.DATABASE_IDLE_TIMEOUT_MS ?? 300_000),
    connectionTimeoutMillis: 15_000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
    application_name: 'astrivo',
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

/**
 * Opens pooled connections ahead of the first request. Establishing a TLS +
 * SCRAM connection to a remote PostgreSQL provider (e.g. Neon) can take
 * seconds; doing it during server startup keeps the first page load fast.
 */
export async function warmPool(connections = 6): Promise<void> {
  const pool = getPool();
  const max = Number(process.env.DATABASE_POOL_MAX ?? 10);
  const count = Math.max(1, Math.min(connections, Number.isFinite(max) ? max : 10));
  const results = await Promise.allSettled(Array.from({ length: count }, () => pool.connect()));
  for (const result of results) {
    if (result.status === 'fulfilled') result.value.release();
  }
}
