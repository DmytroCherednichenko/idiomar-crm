import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { ValidateBy, ValidationOptions } from 'class-validator';
import { isIanaTimeZone, isLocalDate } from './time.js';

/**
 * An ISO 8601 date-time with an explicit offset: `2026-12-11T13:00:00Z` or
 * `2026-12-11T10:00:00-03:00`. Seconds and fractions are optional. A value without an offset
 * (`2026-12-11T10:00`) is rejected, because the server cannot know which 10:00 it means.
 */
const INSTANT =
  /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,9})?)?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)$/;

/** Parses an instant string as described above, or returns undefined. */
export function parseInstant(value: unknown): Date | undefined {
  if (typeof value !== 'string') return undefined;
  const match = INSTANT.exec(value);
  // The date part is checked on its own: Date would turn 2026-02-30 into 2 March.
  if (!match || !isLocalDate(`${match[1]}-${match[2]}-${match[3]}`)) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

const INSTANT_MESSAGE =
  '$property must be an ISO 8601 date-time with an offset, e.g. 2026-12-11T13:00:00Z';

/**
 * DTO property holding an instant. The request carries a string (see parseInstant); the DTO
 * receives a Date, normalized to UTC. Responses serialize Dates as UTC (`...Z`) on their own.
 */
export function IsInstant(options?: ValidationOptions): PropertyDecorator {
  return applyDecorators(
    ApiProperty({ type: String, format: 'date-time', example: '2026-12-11T13:00:00Z' }),
    // Runs before validation: valid strings become Dates, anything else is left for the validator to reject.
    Transform(({ value }: { value: unknown }) => parseInstant(value) ?? value),
    ValidateBy(
      { name: 'isInstant', validator: { validate: (value) => value instanceof Date } },
      { message: INSTANT_MESSAGE, ...options },
    ),
  );
}

/** DTO property holding an IANA time zone name, e.g. `America/Argentina/Buenos_Aires`. */
export function IsIanaTimeZone(options?: ValidationOptions): PropertyDecorator {
  return applyDecorators(
    ApiProperty({ type: String, example: 'America/Argentina/Buenos_Aires' }),
    ValidateBy(
      { name: 'isIanaTimeZone', validator: { validate: (value) => isIanaTimeZone(value) } },
      {
        message: '$property must be an IANA time zone, e.g. America/Argentina/Buenos_Aires',
        ...options,
      },
    ),
  );
}

/** DTO property holding a local calendar date, `YYYY-MM-DD` (e.g. a homework due date). */
export function IsLocalDate(options?: ValidationOptions): PropertyDecorator {
  return applyDecorators(
    ApiProperty({ type: String, format: 'date', example: '2026-12-11' }),
    ValidateBy(
      { name: 'isLocalDate', validator: { validate: (value) => isLocalDate(value) } },
      { message: '$property must be a date written YYYY-MM-DD', ...options },
    ),
  );
}
