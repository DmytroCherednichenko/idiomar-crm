import { Prisma } from '../../generated/prisma/client.js';
import { getPostgresErrorCode } from './postgres-error.js';

// Mirrors the error shape Prisma 7 + @prisma/adapter-pg produces (see the e2e test for the real thing).
function prismaError(code: string, meta?: Record<string, unknown>) {
  return new Prisma.PrismaClientKnownRequestError('database error', {
    code,
    clientVersion: '7',
    meta,
  });
}

describe('getPostgresErrorCode', () => {
  it('reads the SQLSTATE from the driver adapter error', () => {
    const error = prismaError('P2039', {
      driverAdapterError: { cause: { originalCode: '23P01', kind: 'postgres' } },
    });
    expect(getPostgresErrorCode(error)).toBe('23P01');
  });

  it('returns undefined when the Prisma error has no driver adapter cause', () => {
    expect(getPostgresErrorCode(prismaError('P2025'))).toBeUndefined();
  });

  it('returns undefined for errors that are not Prisma errors', () => {
    expect(getPostgresErrorCode(new Error('boom'))).toBeUndefined();
    expect(
      getPostgresErrorCode({ meta: { driverAdapterError: { cause: { originalCode: '23P01' } } } }),
    ).toBeUndefined();
  });
});
