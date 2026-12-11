import { HttpStatus } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Stable, machine-readable error codes. Clients (the Angular app) switch on `code` to choose
 * the message they show, so a code never changes meaning once released.
 *
 * Feature-specific codes are passed when throwing a built-in exception:
 *   throw new NotFoundException('Student not found.', { errorCode: ErrorCode.NotFound });
 * Without an errorCode, the code is derived from the HTTP status (see codeForStatus).
 */
export const ErrorCode = {
  /** The request body, query or path parameters failed validation; see `details`. */
  ValidationFailed: 'VALIDATION_FAILED',
  /** The tutor already has a lesson that overlaps this time (SQLSTATE 23P01). */
  LessonOverlap: 'LESSON_OVERLAP',
  /** A record with the same unique value already exists (SQLSTATE 23505). */
  AlreadyExists: 'ALREADY_EXISTS',
  /** The request refers to a record that does not exist, or one that is still in use (23503). */
  ReferenceConflict: 'REFERENCE_CONFLICT',
  /** The data breaks a business rule enforced by the database (CHECK constraint, 23514). */
  RuleViolation: 'RULE_VIOLATION',
  /** The record to change does not exist (Prisma P2025). */
  NotFound: 'NOT_FOUND',
  /** The health check could not reach the database (503). */
  DatabaseUnavailable: 'DATABASE_UNAVAILABLE',
  /** Anything unexpected. The details are logged, never returned. */
  InternalError: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

/**
 * The code for an HTTP status when no specific code was given: the HttpStatus enum key,
 * e.g. 404 -> NOT_FOUND, 409 -> CONFLICT, 429 -> TOO_MANY_REQUESTS.
 */
export function codeForStatus(status: number): string {
  if (status >= 500) return ErrorCode.InternalError;
  const name = (HttpStatus as unknown as Record<number, string | undefined>)[status];
  return name ?? 'HTTP_ERROR';
}

/** One invalid field. */
export class ApiErrorDetail {
  /** Path of the invalid field, e.g. `startTime` or `items[0].amount`. */
  @ApiProperty({ example: 'startTime' })
  field: string;

  /** What is wrong with it, in English (the client translates by `code`, not by this text). */
  @ApiProperty({ example: 'startTime must be an ISO 8601 date-time with an offset' })
  issue: string;
}

/** The body of every error response. */
export class ApiError {
  @ApiProperty({ example: 409 })
  statusCode: number;

  /** The HTTP reason phrase. */
  @ApiProperty({ example: 'Conflict' })
  error: string;

  /** Stable machine-readable code; see ErrorCode. */
  @ApiProperty({ example: ErrorCode.LessonOverlap })
  code: string;

  /** Human-readable explanation in English, for logs and developers. */
  @ApiProperty({ example: 'The tutor already has a lesson at this time.' })
  message: string;

  /** Field-level problems; present only for validation errors. */
  @ApiPropertyOptional({ type: [ApiErrorDetail] })
  details?: ApiErrorDetail[];
}
