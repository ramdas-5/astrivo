import { NextResponse, type NextRequest } from 'next/server';
import { ZodError, type ZodType } from 'zod';
import {
  AppError,
  appUrl,
  logger,
  rateLimit,
  rateLimited,
  unauthorized,
  validation,
  type AuthContext,
} from '@astrivo/core';
import { getDb } from '@astrivo/database';
import type { ErrorCode } from '@astrivo/contracts';
import { optionalSession } from './session';

export interface ApiContext<P> {
  params: P;
  requestId: string;
  user: AuthContext | null;
  ip: string;
}

type Handler<P> = (request: NextRequest, context: ApiContext<P>) => Promise<unknown>;

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function requestIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim() ?? 'unknown';
  return request.headers.get('x-real-ip') ?? '127.0.0.1';
}

/**
 * CSRF hardening for cookie sessions: browsers send Origin on cross-site
 * mutations. Same-origin and non-browser clients (no Origin) pass through;
 * session cookies are also SameSite=Lax.
 */
function assertSameOrigin(request: NextRequest): void {
  if (!MUTATING.has(request.method)) return;
  const origin = request.headers.get('origin');
  if (!origin) return;
  const allowed = new Set<string>();
  try {
    allowed.add(new URL(appUrl()).origin);
  } catch {
    /* configuration errors are handled elsewhere */
  }
  allowed.add(request.nextUrl.origin);
  const host = request.headers.get('host');
  if (host) allowed.add(`http://${host}`);
  if (!allowed.has(origin)) {
    throw new AppError('FORBIDDEN', 'This request came from an unexpected origin.', 403);
  }
}

function failure(
  code: ErrorCode,
  message: string,
  status: number,
  details: Record<string, string[]> | null,
  requestId: string,
): NextResponse {
  return NextResponse.json(
    { error: { code, message, requestId, details } },
    { status, headers: { 'x-request-id': requestId, 'cache-control': 'no-store' } },
  );
}

/**
 * Connection-level failures mean the database is unreachable, which is an
 * operational outage rather than a bug. Reporting it as such beats the
 * generic "something went wrong" message that hides the real cause.
 */
function isDatabaseUnavailable(error: unknown): boolean {
  // Drizzle wraps driver failures in DrizzleQueryError, so inspect the cause
  // chain rather than only the top-level error.
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current; depth += 1) {
    const code = (current as { code?: string }).code;
    if (
      code === 'ECONNREFUSED' ||
      code === 'ENOTFOUND' ||
      code === 'ETIMEDOUT' ||
      code === 'ECONNRESET' ||
      code === '57P01' ||
      code === '57P03'
    ) {
      return true;
    }
    const message = current instanceof Error ? current.message : '';
    if (
      /connection (terminated|refused|timeout)|terminating connection|database system is (starting up|shutting down)/i.test(
        message,
      )
    ) {
      return true;
    }
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

function zodDetails(error: ZodError): Record<string, string[]> {
  const details: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const path = issue.path.length > 0 ? issue.path.join('.') : 'form';
    details[path] = [...(details[path] ?? []), issue.message];
  }
  return details;
}

export function defineRoute<P extends Record<string, string> = Record<string, never>>(
  handler: Handler<P>,
) {
  return async (request: NextRequest, context?: { params?: Promise<P> }): Promise<NextResponse> => {
    const requestId = crypto.randomUUID();
    try {
      assertSameOrigin(request);
      const params = ((await context?.params) ?? {}) as P;
      const user = await optionalSession();
      const result = await handler(request, { params, requestId, user, ip: requestIp(request) });
      if (result instanceof NextResponse) {
        result.headers.set('x-request-id', requestId);
        return result;
      }
      return NextResponse.json(
        { data: result ?? null, meta: { requestId } },
        { headers: { 'x-request-id': requestId, 'cache-control': 'no-store' } },
      );
    } catch (error) {
      if (error instanceof AppError) {
        return failure(error.code, error.message, error.status, error.details, requestId);
      }
      if (error instanceof ZodError) {
        return failure(
          'VALIDATION_ERROR',
          'Check the highlighted fields and try again.',
          400,
          zodDetails(error),
          requestId,
        );
      }
      if (isDatabaseUnavailable(error)) {
        logger.error('api.database_unavailable', {
          requestId,
          method: request.method,
          path: request.nextUrl.pathname,
          error: error instanceof Error ? error.message.slice(0, 300) : 'unknown',
        });
        return failure(
          'SERVICE_UNAVAILABLE',
          'Astrivo cannot reach its database right now. Start PostgreSQL and try again.',
          503,
          null,
          requestId,
        );
      }
      logger.error('api.unhandled', {
        requestId,
        method: request.method,
        path: request.nextUrl.pathname,
        error: error instanceof Error ? error.message.slice(0, 300) : 'unknown',
      });
      return failure(
        'INTERNAL',
        'Something went wrong on our side. Try again in a moment.',
        500,
        null,
        requestId,
      );
    }
  };
}

/** Authenticated variant. Every protected route goes through this. */
export function defineProtectedRoute<P extends Record<string, string> = Record<string, never>>(
  handler: (
    request: NextRequest,
    context: Omit<ApiContext<P>, 'user'> & {
      user: AuthContext['user'];
      auth: AuthContext;
    },
  ) => Promise<unknown>,
) {
  return defineRoute<P>(async (request, context) => {
    if (!context.user) throw unauthorized();
    return handler(request, { ...context, user: context.user.user, auth: context.user });
  });
}

export async function readJson<T>(request: NextRequest, schema: ZodType<T>): Promise<T> {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    throw validation('Send a valid JSON request body.');
  }
  return schema.parse(payload);
}

export function readSearchParam(request: NextRequest, key: string, max = 200): string | null {
  const value = request.nextUrl.searchParams.get(key);
  if (!value) return null;
  return value.slice(0, max);
}

export function enforceRateLimit(key: string, limit: number, windowMs: number): void {
  const result = rateLimit(key, limit, windowMs);
  if (!result.ok) throw rateLimited();
}

export function db() {
  return getDb();
}

export function jsonMessage(message: string): NextResponse {
  return NextResponse.json({ error: { code: 'NOT_FOUND', message, requestId: '', details: null } }, {
    status: 404,
  });
}
