import { Pool } from 'pg';
import './load-env';
import { databaseUrl } from './index';
import { migrate } from './migrate';

/**
 * Isolated development reset. Refuses production outright and additionally
 * requires an explicit confirmation variable so it cannot run by accident.
 */
async function reset() {
  if (process.env.NODE_ENV === 'production') {
    console.error('[reset] Refusing to reset a production database.');
    process.exitCode = 1;
    return;
  }
  if (process.env.CONFIRM_DB_RESET !== 'yes') {
    console.error(
      '[reset] This destroys all data in the configured database.\n' +
        '        Re-run with CONFIRM_DB_RESET=yes (development/test only).',
    );
    process.exitCode = 1;
    return;
  }

  const pool = new Pool({ connectionString: databaseUrl(), max: 1 });
  try {
    await pool.query('DROP SCHEMA IF EXISTS public CASCADE');
    await pool.query('CREATE SCHEMA public');
    console.log('[reset] Schema dropped and recreated');
  } finally {
    await pool.end();
  }

  await migrate();
  console.log('[reset] Migrations applied. Run `pnpm db:seed` for fixtures.');
}

reset().catch((error) => {
  console.error('[reset] failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
