import { Prisma } from '../generated/prisma/client.js';
import { BillingLedger } from './billing-ledger.js';

const d = (day: number) => new Date(Date.UTC(2026, 0, day));
const usd = (value: number) => new Prisma.Decimal(value);
const amounts = (ledger: BillingLedger) =>
  ledger.allocations().map((a) => `${a.paymentId}->${a.chargeId}:${a.amountApplied.toFixed(2)}`);

describe('BillingLedger', () => {
  it('settles the oldest charge only when credit covers all of it', () => {
    const ledger = new BillingLedger();
    ledger.addCharge('c1', d(1), usd(20));
    ledger.addCharge('c2', d(2), usd(10));
    ledger.addPayment('p1', d(3), usd(15));

    // 15 covers c2 but not c1, and FIFO never skips the oldest charge.
    expect(ledger.allocations()).toEqual([]);
    expect(ledger.credit().toFixed(2)).toBe('15.00');

    ledger.addPayment('p2', d(4), usd(20));
    expect(amounts(ledger)).toEqual(['p1->c1:15.00', 'p2->c1:5.00', 'p2->c2:10.00']);
    expect(ledger.credit().toFixed(2)).toBe('5.00');
    expect(ledger.outstanding().toFixed(2)).toBe('0.00');
  });

  it('settles a new charge from existing credit', () => {
    const ledger = new BillingLedger();
    ledger.addPayment('p1', d(1), usd(100));
    ledger.addCharge('c1', d(2), usd(30));
    expect(amounts(ledger)).toEqual(['p1->c1:30.00']);
    expect(ledger.credit().toFixed(2)).toBe('70.00');
  });

  it('releases a settled charge on adjustment and settles its new net amount', () => {
    const ledger = new BillingLedger();
    ledger.addPayment('p1', d(1), usd(50));
    ledger.addCharge('c1', d(2), usd(30));
    ledger.adjust('c1', d(3), usd(-5));
    expect(amounts(ledger)).toEqual(['p1->c1:25.00']);
    expect(ledger.credit().toFixed(2)).toBe('25.00');

    ledger.adjust('c1', d(4), usd(-25)); // a reversal: net 0, nothing to settle
    expect(ledger.allocations()).toEqual([]);
    expect(ledger.credit().toFixed(2)).toBe('50.00');
  });

  it('leaves a charge open when an increase exceeds the credit', () => {
    const ledger = new BillingLedger();
    ledger.addPayment('p1', d(1), usd(30));
    ledger.addCharge('c1', d(2), usd(30));
    ledger.adjust('c1', d(3), usd(10));
    expect(ledger.allocations()).toEqual([]);
    expect(ledger.outstanding().toFixed(2)).toBe('40.00');
  });

  it('drops a voided payment and re-runs FIFO with the remaining credit', () => {
    const ledger = new BillingLedger();
    ledger.addCharge('c1', d(1), usd(20));
    ledger.addCharge('c2', d(2), usd(20));
    ledger.addPayment('p1', d(3), usd(10));
    ledger.addPayment('p2', d(4), usd(200)); // mistyped; should have been 20
    expect(amounts(ledger)).toEqual(['p1->c1:10.00', 'p2->c1:10.00', 'p2->c2:20.00']);

    ledger.void('p2', d(5));
    expect(ledger.allocations()).toEqual([]);
    expect(ledger.credit().toFixed(2)).toBe('10.00');

    ledger.addPayment('p3', d(5), usd(20));
    expect(amounts(ledger)).toEqual(['p1->c1:10.00', 'p3->c1:10.00']);
    expect(ledger.outstanding().toFixed(2)).toBe('20.00');
  });

  it('rejects an adjustment that makes a charge negative', () => {
    const ledger = new BillingLedger();
    ledger.addCharge('c1', d(1), usd(10));
    expect(() => ledger.adjust('c1', d(2), usd(-11))).toThrow(/negative/);
  });
});
