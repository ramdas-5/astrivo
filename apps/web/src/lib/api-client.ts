export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: Record<string, string[]> | null;

  constructor(
    message: string,
    options: { code?: string; status?: number; details?: Record<string, string[]> | null } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = options.code ?? 'INTERNAL';
    this.status = options.status ?? 500;
    this.details = options.details ?? null;
  }

  fieldError(field: string): string | undefined {
    return this.details?.[field]?.[0];
  }
}

interface ApiEnvelope<T> {
  data: T;
  meta: { requestId: string };
}

interface ApiFailure {
  error: { code: string; message: string; requestId: string; details: Record<string, string[]> | null };
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
  const response = await fetch(`/api/v1${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init.body && !isFormData ? { 'content-type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const failure = payload as ApiFailure | null;
    throw new ApiError(
      failure?.error?.message ?? `Request failed with status ${response.status}.`,
      {
        code: failure?.error?.code ?? 'INTERNAL',
        status: response.status,
        details: failure?.error?.details ?? null,
      },
    );
  }

  return (payload as ApiEnvelope<T>).data;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Try again.';
}
