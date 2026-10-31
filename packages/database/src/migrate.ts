import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import './load-env';
import { databaseUrl } from './index';

const MIGRATIONS_DIR = existsSync(path.resolve(process.cwd(), 'migrations'))
  ? path.resolve(process.cwd(), 'migrations')
  : path.resolve(process.cwd(), 'packages/database/migrations');

export async function migrate(): Promise<void> {
  const pool = new Pool({ connectionString: databaseUrl(), max: 1 });
  try {
    await pool.query(
      'CREATE TABLE IF NOT EXISTS _astrivo_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
    );
    const files = existsSync(MIGRATIONS_DIR)
      ? readdirSync(MIGRATIONS_DIR)
          .filter((file) => file.endsWith('.sql'))
          .sort()
      : [];

    if (files.length === 0) {
      console.warn('[migrate] No SQL migrations found. Run `pnpm db:generate` first.');
      return;
    }

    for (const file of files) {
      const { rowCount } = await pool.query('SELECT 1 FROM _astrivo_migrations WHERE id = $1', [
        file,
      ]);
      if (rowCount) continue;

      const sql = readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        // Drizzle separates statements with a marker comment; plain pg can run
        // the whole file as one multi-statement query inside the transaction.
        await client.query(sql);
        await client.query('INSERT INTO _astrivo_migrations (id) VALUES ($1)', [file]);
        await client.query('COMMIT');
        console.log(`[migrate] applied ${file}`);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    }
    console.log('[migrate] up to date');
  } finally {
    await pool.end();
  }
}

const invokedDirectly = process.argv[1]?.replace(/\\/g, '/').endsWith('src/migrate.ts');
if (invokedDirectly) {
  migrate().catch((error) => {
    console.error('[migrate] failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
