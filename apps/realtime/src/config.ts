import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadEnv } from 'dotenv';
import { appUrl, internalGatewaySecret, sessionCookieName } from '@astrivo/core';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../../..');

// Load the shared repository environment before any service reads it.
loadEnv({ path: path.join(repoRoot, '.env.local'), override: false, quiet: true });
loadEnv({ path: path.join(repoRoot, '.env'), override: false, quiet: true });

export const PORT = Number(process.env.REALTIME_SERVER_PORT ?? 4001);

export function allowedOrigins(): string[] {
  const configured = (process.env.REALTIME_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const defaults = [appUrl()];
  if (process.env.NODE_ENV !== 'production') {
    defaults.push('http://localhost:3000', `http://127.0.0.1:3000`);
  }
  return [...new Set([...defaults, ...configured])];
}

export const cookieName = sessionCookieName();

export function gatewaySecret(): string | null {
  return internalGatewaySecret();
}
