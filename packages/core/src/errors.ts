import type { ErrorCode } from '@astrivo/contracts';

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details: Record<string, string[]> | null;

  constructor(code: ErrorCode, message: string, status: number, details?: Record<string, string[]>) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.details = details ?? null;
  }
}

export const unauthorized = (message = 'Sign in to continue.') =>
  new AppError('UNAUTHENTICATED', message, 401);

export const forbidden = (message = "You don't have access to this resource.") =>
  new AppError('FORBIDDEN', message, 403);

export const notFound = (message = 'This resource could not be found.') =>
  new AppError('NOT_FOUND', message, 404);

export const conflict = (message = 'That action conflicts with the current state.') =>
  new AppError('CONFLICT', message, 409);

export const validation = (message: string, details?: Record<string, string[]>) =>
  new AppError('VALIDATION_ERROR', message, 400, details);

export const rateLimited = (message = 'Too many attempts. Try again shortly.') =>
  new AppError('RATE_LIMITED', message, 429);

export const notConfigured = (message: string) =>
  new AppError('MEDIA_NOT_CONFIGURED', message, 503);

export const payloadTooLarge = (message = 'That file is too large.') =>
  new AppError('PAYLOAD_TOO_LARGE', message, 413);
