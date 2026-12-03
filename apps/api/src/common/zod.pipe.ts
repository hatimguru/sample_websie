import { PipeTransform } from '@nestjs/common';
import type { ZodIssue, ZodTypeAny, z } from 'zod';
import { AppError } from './errors';

/**
 * Validates and normalises a request body or query. Failures become a 422 response
 * whose `fields` map each field to a short code the clients translate:
 * `required`, `too_short`, `email`, `invalid`, or a schema-specific code.
 */
export class ZodPipe<S extends ZodTypeAny> implements PipeTransform<unknown, z.output<S>> {
  constructor(private readonly schema: S) {}

  transform(value: unknown): z.output<S> {
    const input = value ?? {};
    const result = this.schema.safeParse(input);
    if (result.success) return result.data;

    const fields: Record<string, string> = {};
    for (const issue of result.error.issues) {
      fields[issue.path.join('.') || '_'] ??= codeFor(issue, valueAt(input, issue.path));
    }
    throw new AppError(422, 'validation_failed', 'Some fields are invalid', fields);
  }
}

function valueAt(input: unknown, path: (string | number)[]): unknown {
  return path.reduce<unknown>((v, key) => (v !== null && typeof v === 'object' ? (v as Record<string, unknown>)[key] : undefined), input);
}

function codeFor(issue: ZodIssue, value: unknown): string {
  if (issue.code === 'custom') return issue.message;
  if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) return 'required';
  if (issue.code === 'too_small') return 'too_short';
  if (issue.code === 'invalid_string' && issue.validation === 'email') return 'email';
  return 'invalid';
}
