import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { STATUS_CODES } from 'node:http';
import { mapDatabaseError } from '../database/database-error.js';
import { ApiError, codeForStatus, ErrorCode } from './api-error.js';
import { InputValidationException } from './validation.js';

/**
 * Answers every error with the API's error shape (ApiError):
 * - HttpExceptions keep their status and message; `code` comes from the exception's errorCode,
 *   or from the status when it has none;
 * - known database errors are mapped by mapDatabaseError (e.g. SQLSTATE 23P01 -> 409 LESSON_OVERLAP);
 * - anything else is logged and answered with a bare 500, so internal details never leak.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const body = this.toBody(exception);
    const response: unknown = host.switchToHttp().getResponse();
    this.adapterHost.httpAdapter.reply(response, body, body.statusCode);
  }

  private toBody(exception: unknown): ApiError {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      if (status >= 500) this.logUnexpected(exception);
      const body = base(status, exception.errorCode ?? codeForStatus(status), messageOf(exception));
      if (exception instanceof InputValidationException) body.details = exception.details;
      return body;
    }

    const mapped = mapDatabaseError(exception);
    if (mapped) return base(mapped.status, mapped.code, mapped.message);

    this.logUnexpected(exception);
    return base(HttpStatus.INTERNAL_SERVER_ERROR, ErrorCode.InternalError, 'Internal server error');
  }

  private logUnexpected(exception: unknown): void {
    if (exception instanceof Error) {
      this.logger.error(`${exception.name}: ${exception.message}`, exception.stack);
    } else {
      this.logger.error(`Non-error thrown: ${String(exception)}`);
    }
  }
}

function base(status: number, code: string, message: string): ApiError {
  return { statusCode: status, error: STATUS_CODES[status] ?? 'Error', code, message };
}

/** The exception's message as one string. 5xx messages are replaced, as they may hold internals. */
function messageOf(exception: HttpException): string {
  const status = exception.getStatus();
  if (status >= 500) return STATUS_CODES[status] ?? 'Internal server error';
  const response = exception.getResponse();
  if (typeof response === 'string') return response;
  const message = (response as { message?: unknown }).message;
  if (typeof message === 'string') return message;
  if (Array.isArray(message)) return message.map(String).join('; ');
  return exception.message;
}
