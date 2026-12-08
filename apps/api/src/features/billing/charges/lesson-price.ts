import { Prisma } from '../../../generated/prisma/client.js';

/**
 * The full price of a lesson: hourly_rate × duration_minutes / 60, rounded to cents
 * (half up). The spec does not yet fix the rounding rule; #26 should decide it.
 */
export function lessonPrice(hourlyRate: Prisma.Decimal, durationMinutes: number): Prisma.Decimal {
  return hourlyRate.mul(durationMinutes).div(60).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}
