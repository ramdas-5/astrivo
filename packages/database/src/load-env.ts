import { existsSync } from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

/**
 * Load environment for workspace scripts (migrate/seed/drizzle-kit).
 * Next.js loads .env.local itself; standalone scripts do not.
 * Searches upward so the script works from any workspace directory.
 */
let dir = process.cwd();
for (let depth = 0; depth < 6; depth += 1) {
  for (const file of ['.env.local', '.env']) {
    const candidate = path.join(dir, file);
    if (existsSync(candidate)) dotenv.config({ path: candidate, override: false });
  }
  const parent = path.dirname(dir);
  if (parent === dir) break;
  dir = parent;
}
