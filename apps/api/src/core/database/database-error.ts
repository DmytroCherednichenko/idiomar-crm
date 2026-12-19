import { HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../http/api-error.js';
import { Prisma } from '../../generated/prisma/client.js';
import { getPostgresErrorCode, PostgresErrorCode } from './postgres-error.js';

export interface MappedDatabaseError {
  status: HttpStatus;
  code: ErrorCode;
  message: string;
}

/**
 * SQLSTATEs that represent an expected business conflict rather than a bug.
 * Messages are generic on purpose: the database detail (e.g. the conflicting lesson id)
 * can refer to another student's records and is not returned to the client.
 */
const BY_SQLSTATE: Partial<Record<string, MappedDatabaseError>> = {
  [PostgresErrorCode.ExclusionViolation]: {
    status: HttpStatus.CONFLICT,
    code: ErrorCode.LessonOverlap,
    message: 'The tutor already has a lesson at this time.',
  },
  [PostgresErrorCode.UniqueViolation]: {
    status: HttpStatus.CONFLICT,
    code: ErrorCode.AlreadyExists,
    message: 'A record with the same value already exists.',
  },
  [PostgresErrorCode.ForeignKeyViolation]: {
    status: HttpStatus.CONFLICT,
    code: ErrorCode.ReferenceConflict,
    message: 'The request refers to a record that does not exist or is still in use.',
  },
  [PostgresErrorCode.CheckViolation]: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    code: ErrorCode.RuleViolation,
    message: 'The data breaks a business rule.',
  },
};

/** Prisma error codes raised by the client itself, without a SQLSTATE. */
const BY_PRISMA_CODE: Partial<Record<string, MappedDatabaseError>> = {
  // An update or delete found no record to change.
  P2025: {
    status: HttpStatus.NOT_FOUND,
    code: ErrorCode.NotFound,
    message: 'The record was not found.',
  },
};

/**
 * Maps a known database error to an HTTP answer, or returns undefined when the error is
 * unexpected (the caller then logs it and answers 500). SQLSTATEs not listed here, such as
 * 55000 from the append-only ledger triggers, mean a bug in the service and stay a 500.
 */
export function mapDatabaseError(error: unknown): MappedDatabaseError | undefined {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return undefined;
  const sqlState = getPostgresErrorCode(error);
  if (sqlState) return BY_SQLSTATE[sqlState];
  return BY_PRISMA_CODE[error.code];
}
