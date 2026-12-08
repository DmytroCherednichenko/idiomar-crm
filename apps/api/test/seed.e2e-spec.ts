import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword, verifyPassword } from '../src/features/identity/auth/password.js';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { buildSeedRows, DatabaseNotEmptyError, seedDatabase } from '../src/seed/seed.js';

// A fixed reference time, so the generated data is the same on every run.
const NOW = new Date('2026-12-07T15:00:00Z');
const PASSWORD = 'demo-password';
let passwordHash: string;
let prisma: PrismaClient;

const count = async (sql: TemplateStringsArray, ...values: unknown[]) =>
  Number((await prisma.$queryRaw<{ n: bigint }[]>(sql, ...values))[0].n);

beforeAll(async () => {
  passwordHash = await hashPassword(PASSWORD);
  prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
  });
  await seedDatabase(prisma, { passwordHash, now: NOW });
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('seed', () => {
  it('builds the same rows, ids included, for the same reference time', () => {
    const a = buildSeedRows({ passwordHash: 'x', now: NOW });
    const b = buildSeedRows({ passwordHash: 'x', now: NOW });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('refuses to run on a database that already has data', async () => {
    await expect(seedDatabase(prisma, { passwordHash, now: NOW })).rejects.toBeInstanceOf(
      DatabaseNotEmptyError,
    );
  });

  it('creates two demo tutors who can log in with the seed password', async () => {
    const tutors = await prisma.user.findMany({
      where: { role: 'tutor' },
      orderBy: { email: 'asc' },
    });
    expect(tutors.map((t) => t.email)).toEqual([
      'english.tutor@example.com',
      'spanish.tutor@example.com',
    ]);
    expect(await verifyPassword(tutors[0].passwordHash!, PASSWORD)).toBe(true);
    const languages = await prisma.studentProfile.groupBy({ by: ['tutorId', 'targetLanguage'] });
    expect(languages).toHaveLength(2); // one language per tutor
  });

  describe('billing is consistent with the ledger rules', () => {
    it('keeps unallocated_credit equal to non-voided payments minus allocations', async () => {
      expect(
        await count`
          SELECT count(*) AS n
          FROM student_billing_accounts ba
          WHERE ba.unallocated_credit <> (
            SELECT COALESCE(SUM(p.verified_amount), 0) FROM payments p
            WHERE p.student_id = ba.student_id AND p.currency = ba.currency
              AND NOT EXISTS (SELECT 1 FROM payment_voids v WHERE v.payment_id = p.id)
          ) - (
            SELECT COALESCE(SUM(a.amount_applied), 0) FROM payment_allocations a
            WHERE a.student_id = ba.student_id AND a.currency = ba.currency
          )`,
      ).toBe(0);
    });

    it('settles each charge fully or not at all', async () => {
      expect(
        await count`
          WITH net AS (
            SELECT c.id, c.amount_due + COALESCE(SUM(adj.amount_delta), 0) AS net
            FROM charges c LEFT JOIN charge_adjustments adj ON adj.charge_id = c.id
            GROUP BY c.id
          ), applied AS (
            SELECT charge_id, SUM(amount_applied) AS applied FROM payment_allocations GROUP BY charge_id
          )
          SELECT count(*) AS n FROM net JOIN applied ON applied.charge_id = net.id
          WHERE applied.applied <> net.net`,
      ).toBe(0);
    });

    it('never allocates more than a payment, nor from a voided payment', async () => {
      expect(
        await count`
          SELECT count(*) AS n FROM payments p
          WHERE (SELECT COALESCE(SUM(amount_applied), 0) FROM payment_allocations a WHERE a.payment_id = p.id)
                > p.verified_amount
             OR (EXISTS (SELECT 1 FROM payment_voids v WHERE v.payment_id = p.id)
                 AND EXISTS (SELECT 1 FROM payment_allocations a WHERE a.payment_id = p.id))`,
      ).toBe(0);
    });

    it('leaves no credit that could settle the oldest open charge (FIFO ran to the end)', async () => {
      expect(
        await count`
          WITH net AS (
            SELECT c.id, c.student_id, c.charged_at,
                   c.amount_due + COALESCE(SUM(adj.amount_delta), 0) AS net
            FROM charges c LEFT JOIN charge_adjustments adj ON adj.charge_id = c.id
            GROUP BY c.id
          ), oldest_open AS (
            SELECT DISTINCT ON (student_id) student_id, net FROM net
            WHERE net > 0 AND NOT EXISTS (SELECT 1 FROM payment_allocations a WHERE a.charge_id = net.id)
            ORDER BY student_id, charged_at, id
          )
          SELECT count(*) AS n FROM oldest_open o
          JOIN student_billing_accounts ba ON ba.student_id = o.student_id
          WHERE ba.unallocated_credit >= o.net`,
      ).toBe(0);
    });

    it('charges nothing to a student with a $0 rate', async () => {
      expect(
        await count`SELECT count(*) AS n FROM charges c JOIN student_profiles sp ON sp.user_id = c.student_id
                    WHERE sp.hourly_rate = 0`,
      ).toBe(0);
    });
  });

  it('gives the English tutor every situation the demo shows', async () => {
    const tutor = await prisma.user.findUniqueOrThrow({
      where: { email: 'english.tutor@example.com' },
    });
    const ofTutor = { student: { tutorId: tutor.id } };
    const [adjustmentTypes, voids, reportStatuses, invitationStatuses, studentStatuses] =
      await Promise.all([
        prisma.chargeAdjustment.findMany({
          where: { charge: ofTutor },
          distinct: ['adjustmentType'],
        }),
        prisma.paymentVoid.count({ where: { payment: ofTutor } }),
        prisma.paymentReport.findMany({ where: ofTutor, distinct: ['status'] }),
        prisma.studentInvitation.findMany({ where: { tutorId: tutor.id }, distinct: ['status'] }),
        prisma.studentProfile.findMany({ where: { tutorId: tutor.id }, distinct: ['status'] }),
      ]);
    expect(adjustmentTypes.map((a) => a.adjustmentType).sort()).toEqual(['correction', 'reversal']);
    expect(voids).toBe(1);
    expect(reportStatuses.map((r) => r.status).sort()).toEqual([
      'dismissed',
      'pending',
      'recorded',
    ]);
    expect(invitationStatuses.map((i) => i.status).sort()).toEqual([
      'accepted',
      'expired',
      'pending',
      'revoked',
    ]);
    expect(studentStatuses.map((s) => s.status).sort()).toEqual(['active', 'archived']);
    // The superseded invitation is the Spanish tutor's, to a student of the English tutor.
    expect(await prisma.studentInvitation.count({ where: { status: 'superseded' } })).toBe(1);

    const lessons = { student: { tutorId: tutor.id } };
    expect(
      await prisma.lesson.count({
        where: { ...lessons, status: 'scheduled', startTime: { gt: NOW } },
      }),
    ).toBeGreaterThan(20);
    expect(
      await prisma.lesson.count({ where: { ...lessons, rescheduledFromLessonId: { not: null } } }),
    ).toBeGreaterThan(0);
    expect(
      await prisma.charge.count({ where: { ...ofTutor, chargeType: 'late_cancellation' } }),
    ).toBeGreaterThan(0);
    for (const status of ['pending', 'submitted', 'reviewed'] as const) {
      expect(await prisma.homework.count({ where: { ...ofTutor, status } })).toBeGreaterThan(0);
    }
    for (const masteryStatus of ['new', 'learning', 'mastered'] as const) {
      expect(
        await prisma.vocabularyItem.count({ where: { ...ofTutor, masteryStatus } }),
      ).toBeGreaterThan(0);
    }
    // At least one student owes money and at least one has credit.
    expect(
      await count`
      SELECT count(DISTINCT c.student_id) AS n FROM charges c
      JOIN student_profiles sp ON sp.user_id = c.student_id
      WHERE sp.tutor_id = ${tutor.id}::uuid
        AND NOT EXISTS (SELECT 1 FROM payment_allocations a WHERE a.charge_id = c.id)`,
    ).toBeGreaterThan(0);
    expect(
      await prisma.studentBillingAccount.count({
        where: { ...ofTutor, unallocatedCredit: { gt: 0 } },
      }),
    ).toBeGreaterThan(0);
  });

  it('keeps all timestamps of past events at or before the reference time', async () => {
    expect(
      await count`
        SELECT (SELECT count(*) FROM charges WHERE charged_at > ${NOW})
             + (SELECT count(*) FROM payments WHERE verified_at > ${NOW})
             + (SELECT count(*) FROM lessons WHERE status = 'completed' AND start_time > ${NOW})
             + (SELECT count(*) FROM lessons WHERE canceled_at > ${NOW})
             + (SELECT count(*) FROM homework WHERE submitted_at > ${NOW} OR reviewed_at > ${NOW}) AS n`,
    ).toBe(0);
  });
});
