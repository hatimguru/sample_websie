import type { ApiErrorBody, ErrorCode } from '@masar/shared';
import type { Dictionary } from '@/i18n';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | 'network',
    readonly fields: Record<string, string> = {},
  ) {
    super(code);
  }
}

/** Browser-side call to the API through the same-origin /api proxy. */
export async function api<T>(method: 'GET' | 'POST' | 'PATCH', path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, 'network');
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = (data as ApiErrorBody | null)?.error;
    throw new ApiError(res.status, error?.code ?? 'internal_error', error?.fields);
  }
  return data as T;
}

export function errorMessage(error: unknown, t: Dictionary): string {
  const code = error instanceof ApiError ? error.code : 'internal_error';
  return t.errors[code] ?? t.errors.internal_error!;
}

/** Translates the API's per-field codes; a field-specific wording wins over the general one. */
export function fieldMessages(error: unknown, t: Dictionary): Record<string, string> {
  if (!(error instanceof ApiError)) return {};
  return Object.fromEntries(
    Object.entries(error.fields).map(([field, code]) => [field, t.fieldErrors[`${field}.${code}`] ?? t.fieldErrors[code] ?? t.fieldErrors.invalid!]),
  );
}
