import { BadRequestException, ValidationError, ValidationPipe } from '@nestjs/common';
import { ApiErrorDetail, ErrorCode } from './api-error.js';

/** Thrown for invalid input; the exception filter copies `details` into the response. */
export class InputValidationException extends BadRequestException {
  constructor(readonly details: ApiErrorDetail[]) {
    super('The request is invalid.', { errorCode: ErrorCode.ValidationFailed });
  }
}

/** Flattens class-validator's error tree into one entry per failed rule, with dotted paths. */
export function toErrorDetails(errors: ValidationError[], parentPath = ''): ApiErrorDetail[] {
  return errors.flatMap((error) => {
    const path = joinPath(parentPath, error.property);
    const own = Object.values(error.constraints ?? {}).map((issue) => ({ field: path, issue }));
    return [...own, ...toErrorDetails(error.children ?? [], path)];
  });
}

function joinPath(parent: string, property: string): string {
  if (!parent) return property;
  return /^\d+$/.test(property) ? `${parent}[${property}]` : `${parent}.${property}`;
}

/**
 * The global pipe for every @Body, @Query and @Param with a DTO class:
 * - unknown properties are rejected, so a typo or a field the client must not set fails loudly;
 * - payloads are turned into DTO instances, so decorators like @IsInstant convert values;
 * - errors use the API's error shape, with one detail per invalid field.
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
    transform: true,
    exceptionFactory: (errors) => new InputValidationException(toErrorDetails(errors)),
  });
}
