import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus, Logger } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { Prisma } from '../../generated/prisma/client.js';
import { getPostgresErrorCode, PostgresErrorCode } from './postgres-error.js';

interface MappedError {
  status: HttpStatus;
  error: string;
  message: string;
}

/**
 * SQLSTATEs that represent an expected business conflict rather than a bug.
 * Messages are generic on purpose: the database detail (e.g. the conflicting lesson id)
 * can refer to another student's records and is not returned to the client.
 */
const MAPPED_ERRORS: Partial<Record<string, MappedError>> = {
  [PostgresErrorCode.ExclusionViolation]: {
    status: HttpStatus.CONFLICT,
    error: 'Conflict',
    message: 'The tutor already has a lesson at this time.',
  },
};

/**
 * Turns known database errors into HTTP responses. Anything not mapped is logged and
 * answered with a plain 500, so internal details do not leak.
 */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(error: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost): void {
    const { httpAdapter } = this.adapterHost;
    const response: unknown = host.switchToHttp().getResponse();
    const sqlState = getPostgresErrorCode(error);
    const mapped = sqlState ? MAPPED_ERRORS[sqlState] : undefined;

    if (mapped) {
      httpAdapter.reply(
        response,
        { statusCode: mapped.status, error: mapped.error, message: mapped.message },
        mapped.status,
      );
      return;
    }

    this.logger.error(
      `Unhandled database error (Prisma ${error.code}, SQLSTATE ${sqlState ?? 'n/a'})`,
      error.stack,
    );
    httpAdapter.reply(
      response,
      { statusCode: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Internal server error' },
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}
