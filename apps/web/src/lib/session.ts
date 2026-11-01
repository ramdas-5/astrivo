import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  getSessionByToken,
  logger,
  sessionCookieName,
  type AuthContext,
} from '@astrivo/core';
import { getDb } from '@astrivo/database';

/** Reads and validates the opaque session cookie against the database. */
export async function readSession(): Promise<AuthContext | null> {
  const store = await cookies();
  const token = store.get(sessionCookieName())?.value;
  if (!token) return null;
  try {
    return await getSessionByToken(getDb(), token);
  } catch (error) {
    // A database outage is not "signed out"; log it so the redirect to the
    // sign-in screen is diagnosable instead of looking like a session expiry.
    logger.warn('session.lookup_failed', {
      error: error instanceof Error ? error.message.slice(0, 200) : 'unknown',
    });
    return null;
  }
}

/**
 * Request-scoped session read. A layout and its page render in the same
 * request, so React's cache turns their two session lookups into one query.
 * Deliberately not used by route handlers, where `cache` is not request-scoped.
 */
const readSessionForRender = cache(readSession);

export async function requireSession(nextPath?: string): Promise<AuthContext> {
  const session = await readSessionForRender();
  if (!session) {
    const target = nextPath ? `/sign-in?next=${encodeURIComponent(nextPath)}` : '/sign-in';
    redirect(target);
  }
  return session;
}

/** Route-handler friendly variant that never redirects. */
export async function optionalSession(): Promise<AuthContext | null> {
  return readSession();
}

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const store = await cookies();
  store.set({
    name: sessionCookieName(),
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
    maxAge: Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000)),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set({
    name: sessionCookieName(),
    value: '',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export function sessionTokenFromRequest(request: Request): string | null {
  const header = request.headers.get('cookie');
  if (!header) return null;
  const name = sessionCookieName();
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}
