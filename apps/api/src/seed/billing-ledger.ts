import { Prisma } from '../generated/prisma/client.js';

const ZERO = new Prisma.Decimal(0);

interface LedgerCharge {
  id: string;
  chargedAt: Date;
  net: Prisma.Decimal;
  /** paymentId → amount applied, with the time the allocation was (re)created. */
  allocations: Map<string, { amount: Prisma.Decimal; allocatedAt: Date }>;
}

interface LedgerPayment {
  id: string;
  verifiedAt: Date;
  amount: Prisma.Decimal;
  /** Part of the payment not yet allocated to a charge. */
  remaining: Prisma.Decimal;
  voided: boolean;
}

export interface AllocationRow {
  paymentId: string;
  chargeId: string;
  amountApplied: Prisma.Decimal;
  allocatedAt: Date;
}

/**
 * An in-memory replay of one student's billing account, following the rules in the data
 * dictionary, so seeded allocations and credit are consistent with what the billing
 * service will produce:
 * - pooled credit settles the oldest open charge (by charged_at, then id) only if it
 *   covers the charge's full net amount; it never skips to a younger, smaller charge;
 * - funds are drawn from the oldest non-voided payments first;
 * - an adjustment to a settled charge releases its allocations, then FIFO runs again;
 * - a void releases every charge the payment funded, drops the payment's money and
 *   runs FIFO again.
 * Until the billing module exists (#26), this is the seed's stand-in for it.
 */
export class BillingLedger {
  private readonly charges: LedgerCharge[] = [];
  private readonly payments: LedgerPayment[] = [];

  addCharge(id: string, chargedAt: Date, amount: Prisma.Decimal): void {
    this.charges.push({ id, chargedAt, net: amount, allocations: new Map() });
    this.charges.sort(
      (a, b) => a.chargedAt.getTime() - b.chargedAt.getTime() || a.id.localeCompare(b.id),
    );
    this.allocate(chargedAt);
  }

  addPayment(id: string, verifiedAt: Date, amount: Prisma.Decimal): void {
    this.payments.push({ id, verifiedAt, amount, remaining: amount, voided: false });
    this.payments.sort(
      (a, b) => a.verifiedAt.getTime() - b.verifiedAt.getTime() || a.id.localeCompare(b.id),
    );
    this.allocate(verifiedAt);
  }

  adjust(chargeId: string, at: Date, delta: Prisma.Decimal): void {
    const charge = this.charge(chargeId);
    const net = charge.net.add(delta);
    if (net.lt(0)) throw new Error(`Adjustment would make charge ${chargeId} negative`);
    this.release(charge);
    charge.net = net;
    this.allocate(at);
  }

  void(paymentId: string, at: Date): void {
    const payment = this.payments.find((p) => p.id === paymentId);
    if (!payment || payment.voided) throw new Error(`Cannot void payment ${paymentId}`);
    for (const charge of this.charges) {
      if (charge.allocations.has(paymentId)) this.release(charge);
    }
    payment.voided = true;
    payment.remaining = ZERO;
    this.allocate(at);
  }

  /** Non-voided payments minus current allocations: student_billing_accounts.unallocated_credit. */
  credit(): Prisma.Decimal {
    return this.payments.reduce((sum, p) => sum.add(p.remaining), ZERO);
  }

  /** Sum of the net amounts of charges that are not settled. */
  outstanding(): Prisma.Decimal {
    return this.openCharges().reduce((sum, c) => sum.add(c.net), ZERO);
  }

  netAmount(chargeId: string): Prisma.Decimal {
    return this.charge(chargeId).net;
  }

  isSettled(chargeId: string): boolean {
    return this.charge(chargeId).allocations.size > 0;
  }

  allocations(): AllocationRow[] {
    return this.charges.flatMap((charge) =>
      [...charge.allocations].map(([paymentId, a]) => ({
        paymentId,
        chargeId: charge.id,
        amountApplied: a.amount,
        allocatedAt: a.allocatedAt,
      })),
    );
  }

  private charge(id: string): LedgerCharge {
    const charge = this.charges.find((c) => c.id === id);
    if (!charge) throw new Error(`Unknown charge ${id}`);
    return charge;
  }

  private openCharges(): LedgerCharge[] {
    return this.charges.filter((c) => c.net.gt(0) && c.allocations.size === 0);
  }

  /** Returns the charge's funds to the payments they came from (unless voided). */
  private release(charge: LedgerCharge): void {
    for (const [paymentId, { amount }] of charge.allocations) {
      const payment = this.payments.find((p) => p.id === paymentId);
      if (payment && !payment.voided) payment.remaining = payment.remaining.add(amount);
    }
    charge.allocations.clear();
  }

  private allocate(at: Date): void {
    for (const charge of this.openCharges()) {
      if (this.credit().lt(charge.net)) return; // strict FIFO: never skip the oldest charge
      let due = charge.net;
      for (const payment of this.payments) {
        if (due.eq(0)) break;
        if (payment.voided || payment.remaining.eq(0)) continue;
        const applied = Prisma.Decimal.min(due, payment.remaining);
        payment.remaining = payment.remaining.sub(applied);
        due = due.sub(applied);
        charge.allocations.set(payment.id, { amount: applied, allocatedAt: at });
      }
    }
  }
}
