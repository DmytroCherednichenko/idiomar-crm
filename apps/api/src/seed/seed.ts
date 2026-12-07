import { PrismaClient } from '../generated/prisma/client.js';
import { buildRows, SeedRows } from './build.js';
import { demoTutors, loadTutors } from './plans.js';
import { Random } from './random.js';

export type SeedScale = 'demo' | 'load';

export interface SeedOptions {
  /** Hash of the password every seeded account gets (see hashPassword). */
  passwordHash: string;
  /** Reference time: history is generated before it and upcoming lessons after it. */
  now?: Date;
  scale?: SeedScale;
  /** Background tutors added by the `load` scale. */
  loadTutorCount?: number;
}

export type SeedSummary = Record<keyof SeedRows, number>;

const SEED = 'idiomar-seed-v1';
const CHUNK = 1000;

export class DatabaseNotEmptyError extends Error {
  constructor() {
    super(
      'The database already has users. The seed only runs on an empty database, because ' +
        'billing records are append-only and cannot be deleted. To start over, run ' +
        '`npx prisma migrate reset` in apps/api: it recreates the database and runs the seed.',
    );
  }
}

/** The rows the seed inserts; pure, so the same options always give the same rows. */
export function buildSeedRows(options: SeedOptions): SeedRows {
  const rng = new Random(SEED);
  const taken = new Set<string>();
  const tutors = demoTutors(rng.fork('demo'), taken);
  if (options.scale === 'load') {
    tutors.push(...loadTutors(rng.fork('load'), options.loadTutorCount ?? 40, 20));
  }
  return buildRows(tutors, {
    now: options.now ?? new Date(),
    rng: rng.fork('rows'),
    passwordHash: options.passwordHash,
  });
}

/**
 * Fills an empty, migrated database with demo data in one transaction, so a failure
 * leaves nothing behind. With the same `now`, the data (ids included) is the same.
 */
export async function seedDatabase(
  prisma: PrismaClient,
  options: SeedOptions,
): Promise<SeedSummary> {
  const rows = buildSeedRows(options);

  await prisma.$transaction(
    async (tx) => {
      if ((await tx.user.count()) > 0) throw new DatabaseNotEmptyError();
      // Parents before children, so every foreign key already has its target.
      const inserts: { [K in keyof SeedRows]: (data: SeedRows[K]) => Promise<unknown> } = {
        users: (data) => tx.user.createMany({ data }),
        tutorProfiles: (data) => tx.tutorProfile.createMany({ data }),
        studentProfiles: (data) => tx.studentProfile.createMany({ data }),
        invitations: (data) => tx.studentInvitation.createMany({ data }),
        lessons: (data) => tx.lesson.createMany({ data }),
        homework: (data) => tx.homework.createMany({ data }),
        vocabulary: (data) => tx.vocabularyItem.createMany({ data }),
        charges: (data) => tx.charge.createMany({ data }),
        adjustments: (data) => tx.chargeAdjustment.createMany({ data }),
        paymentReports: (data) => tx.paymentReport.createMany({ data }),
        payments: (data) => tx.payment.createMany({ data }),
        // Allocations before voids: a void is rejected while its payment has allocations,
        // and the seed's voided payments have none left.
        allocations: (data) => tx.paymentAllocation.createMany({ data }),
        paymentVoids: (data) => tx.paymentVoid.createMany({ data }),
        billingAccounts: (data) => tx.studentBillingAccount.createMany({ data }),
      };
      for (const [table, insert] of Object.entries(inserts) as [
        keyof SeedRows,
        (data: unknown[]) => Promise<unknown>,
      ][]) {
        const data = rows[table];
        for (let i = 0; i < data.length; i += CHUNK) await insert(data.slice(i, i + CHUNK));
      }
    },
    { timeout: 30 * 60_000, maxWait: 10_000 },
  );

  return Object.fromEntries(
    Object.entries(rows).map(([table, data]) => [table, (data as unknown[]).length]),
  ) as SeedSummary;
}
