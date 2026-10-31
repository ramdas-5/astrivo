import { defineConfig } from 'drizzle-kit';
import './src/load-env';
import { databaseUrl } from './src/index';

export default defineConfig({
  schema: './src/schema.ts',
  out: './migrations',
  dialect: 'postgresql',
  dbCredentials: { url: databaseUrl() },
  verbose: true,
  strict: true,
});
