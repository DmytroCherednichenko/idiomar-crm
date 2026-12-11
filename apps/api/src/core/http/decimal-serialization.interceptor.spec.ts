import { Prisma } from '../../generated/prisma/client.js';
import { serializeDecimals } from './decimal-serialization.interceptor.js';

const decimal = (value: string) => new Prisma.Decimal(value);

describe('serializeDecimals', () => {
  it('writes money with exactly two decimals', () => {
    expect(serializeDecimals(decimal('45'))).toBe('45.00');
    expect(serializeDecimals(decimal('45.5'))).toBe('45.50');
    expect(serializeDecimals(decimal('-12.30'))).toBe('-12.30');
  });

  it('walks nested objects, arrays and DTO instances', () => {
    class ChargeDto {
      amountDue = decimal('40');
    }
    const startTime = new Date('2026-12-11T13:00:00Z');

    expect(
      serializeDecimals({
        charges: [new ChargeDto()],
        account: { unallocatedCredit: decimal('0') },
        startTime,
        note: null,
      }),
    ).toEqual({
      charges: [{ amountDue: '40.00' }],
      account: { unallocatedCredit: '0.00' },
      startTime,
      note: null,
    });
  });

  it('leaves streams and other non-plain values alone', () => {
    const stream = new ReadableStream();
    const buffer = Buffer.from('x');
    expect(serializeDecimals(stream)).toBe(stream);
    expect(serializeDecimals(buffer)).toBe(buffer);
  });
});
