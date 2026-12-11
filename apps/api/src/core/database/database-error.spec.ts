import { HttpStatus } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { mapDatabaseError } from './database-error.js';

// Same shape as Prisma 7 + @prisma/adapter-pg errors (see postgres-error.spec.ts).
function databaseError(sqlState: string) {
  return new Prisma.PrismaClientKnownRequestError('database error', {
    code: 'P2039',
    clientVersion: '7',
    meta: { driverAdapterError: { cause: { originalCode: sqlState, kind: 'postgres' } } },
  });
}

describe('mapDatabaseError', () => {
  it.each([
    ['23P01', HttpStatus.CONFLICT, 'LESSON_OVERLAP'],
    ['23505', HttpStatus.CONFLICT, 'ALREADY_EXISTS'],
    ['23503', HttpStatus.CONFLICT, 'REFERENCE_CONFLICT'],
    ['23514', HttpStatus.UNPROCESSABLE_ENTITY, 'RULE_VIOLATION'],
  ])('maps SQLSTATE %s to %i %s', (sqlState, status, code) => {
    expect(mapDatabaseError(databaseError(sqlState))).toMatchObject({ status, code });
  });

  it('maps Prisma P2025 (no record to update or delete) to 404', () => {
    const error = new Prisma.PrismaClientKnownRequestError('not found', {
      code: 'P2025',
      clientVersion: '7',
    });
    expect(mapDatabaseError(error)).toMatchObject({ status: 404, code: 'NOT_FOUND' });
  });

  it('leaves unexpected errors unmapped, e.g. 55000 from the append-only ledger triggers', () => {
    expect(mapDatabaseError(databaseError('55000'))).toBeUndefined();
    expect(mapDatabaseError(new Error('boom'))).toBeUndefined();
  });
});
