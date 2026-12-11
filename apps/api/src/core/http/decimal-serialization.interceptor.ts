import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { Prisma } from '../../generated/prisma/client.js';

/**
 * Money leaves the API as a string with two decimals ("45.00"), never as a JSON number, so
 * clients never round it through floating point. Every Decimal column in the schema is money
 * (DECIMAL(10,2)). Without this, a Decimal serializes as "45" or "45.5".
 */
@Injectable()
export class DecimalSerializationInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(map((body: unknown) => serializeDecimals(body)));
  }
}

/** Returns a copy of `value` with every Prisma.Decimal replaced by its two-decimal string. */
export function serializeDecimals(value: unknown): unknown {
  if (Prisma.Decimal.isDecimal(value)) return (value as Prisma.Decimal).toFixed(2);
  if (Array.isArray(value)) return value.map(serializeDecimals);
  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, serializeDecimals(entry)]),
    );
  }
  return value;
}

/**
 * Plain objects and DTO instances. Excludes whatever JSON.stringify does not walk as a plain
 * object (Dates, Buffers, objects with toJSON) and the streaming values a handler may return
 * (Node and web streams, web Responses, StreamableFile, iterables and async generators).
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') return false;
  const candidate = value as Record<string | symbol, unknown>;
  if (typeof Response !== 'undefined' && value instanceof Response) return false;
  return !['toJSON', 'pipe', 'getReader', 'getStream', Symbol.iterator, Symbol.asyncIterator].some(
    (key) => typeof candidate[key] === 'function',
  );
}
