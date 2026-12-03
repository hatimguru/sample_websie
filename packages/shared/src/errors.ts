/**
 * Stable error codes returned by the API as { error: { code, message, fields? } }.
 * Clients translate by code; `message` is an English fallback for developers.
 */
export const ERROR_CODES = [
  'validation_failed',
  'unauthenticated',
  'forbidden',
  'not_found',
  'rate_limited',
  'invalid_credentials',
  'account_disabled',
  'tenant_suspended',
  'email_taken',
  'mobile_taken',
  'invalid_code',
  'code_expired',
  'too_many_attempts',
  'invalid_token',
  'last_owner',
  'cannot_change_self',
  'owner_only',
  'internal_error',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ApiErrorBody {
  error: { code: ErrorCode; message: string; fields?: Record<string, string> };
}
