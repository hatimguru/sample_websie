import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { ZodError } from 'zod';
import type { ApiErrorBody, ErrorCode } from '@masar/shared';

/** An expected failure with a stable code the clients translate. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
  }
  static unauthenticated = () => new AppError(401, 'unauthenticated', 'Sign in to continue');
  static forbidden = (message = 'You do not have permission to do this') => new AppError(403, 'forbidden', message);
  static notFound = (what = 'Record') => new AppError(404, 'not_found', `${what} not found`);
}

@Catch()
export class ErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('ErrorFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const { status, body } = this.toResponse(exception);
    res.status(status).json(body);
  }

  private toResponse(e: unknown): { status: number; body: ApiErrorBody } {
    if (e instanceof AppError) {
      return { status: e.status, body: { error: { code: e.code, message: e.message, fields: e.fields } } };
    }
    if (e instanceof ZodError) {
      const fields: Record<string, string> = {};
      for (const issue of e.issues) fields[issue.path.join('.') || '_'] ??= issue.message;
      return {
        status: 422,
        body: { error: { code: 'validation_failed', message: 'Some fields are invalid', fields } },
      };
    }
    if (e instanceof HttpException) {
      const status = e.getStatus();
      const code: ErrorCode =
        status === 404 ? 'not_found' : status === 401 ? 'unauthenticated' : status === 403 ? 'forbidden' : 'validation_failed';
      return { status, body: { error: { code, message: e.message } } };
    }
    this.logger.error(e instanceof Error ? (e.stack ?? e.message) : String(e));
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: { error: { code: 'internal_error', message: 'Something went wrong' } },
    };
  }
}
