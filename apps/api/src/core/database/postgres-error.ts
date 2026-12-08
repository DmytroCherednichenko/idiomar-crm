import { Prisma } from '../../generated/prisma/client.js';

/** PostgreSQL SQLSTATE codes raised by our constraints and triggers. */
export const PostgresErrorCode = {
  /** exclusion_violation: trg_lessons_prevent_tutor_overlap (tutor already has a lesson then). */
  ExclusionViolation: '23P01',
  /** check_violation: CHECK constraints and the charge-adjustment / payment-void triggers. */
  CheckViolation: '23514',
  /** unique_violation. */
  UniqueViolation: '23505',
  /** foreign_key_violation. */
  ForeignKeyViolation: '23503',
  /** object_not_in_prerequisite_state: append-only tables (charges, payments, ...). */
  ObjectNotInPrerequisiteState: '55000',
} as const;

/**
 * Returns the PostgreSQL SQLSTATE behind a Prisma error, or undefined.
 *
 * With a driver adapter, Prisma wraps database errors in a PrismaClientKnownRequestError
 * whose own `code` is generic (P2039 for model queries, P2010 for raw queries, P2002 for
 * unique violations...). The original SQLSTATE is in `meta.driverAdapterError.cause`.
 * This shape is a Prisma 7 implementation detail, so it is read in this one place only.
 */
export function getPostgresErrorCode(error: unknown): string | undefined {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return undefined;
  const driverError = error.meta?.driverAdapterError as
    { cause?: { originalCode?: unknown } } | undefined;
  const code = driverError?.cause?.originalCode;
  return typeof code === 'string' ? code : undefined;
}
