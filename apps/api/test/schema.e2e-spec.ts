import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

// Checks that the migrated test database has the constraints and triggers of
// docs/esquema-fisico-ddl.html that Prisma cannot express in schema.prisma, and that
// the key ones behave as documented. Behaviour tests share one transaction and wrap each
// statement in a savepoint, so an expected error does not abort the following checks.

const connectionString = process.env.DATABASE_URL;

const EXPECTED_ENUMS: Record<string, string[]> = {
  auth_provider: ['local', 'google'],
  cefr_level: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
  charge_adjustment_type: ['correction', 'reversal'],
  charge_type: ['completed_lesson', 'late_cancellation'],
  homework_status: ['pending', 'submitted', 'reviewed'],
  lesson_status: ['scheduled', 'completed', 'canceled'],
  mastery_status: ['new', 'learning', 'mastered'],
  payment_report_status: ['pending', 'recorded', 'dismissed'],
  student_invitation_status: ['pending', 'accepted', 'revoked', 'superseded', 'expired'],
  student_status: ['active', 'archived'],
  user_role: ['tutor', 'student'],
};

const EXPECTED_CHECKS = [
  'chk_allocations_amount',
  'chk_billing_accounts_credit',
  'chk_charge_adjustments_nonzero',
  'chk_charge_adjustments_reversal',
  'chk_charges_amount_due',
  'chk_charges_currency',
  'chk_lessons_cancellation_audit',
  'chk_lessons_cancellation_cutoff',
  'chk_lessons_duration',
  'chk_payment_allocations_currency',
  'chk_payment_reports_amount',
  'chk_payment_reports_reported_currency',
  'chk_payments_currency',
  'chk_payments_verified_amount',
  'chk_student_billing_accounts_currency',
  'chk_student_invitations_acceptance',
  'chk_student_invitations_currency',
  'chk_student_invitations_expiry',
  'chk_student_invitations_hourly_rate',
  'chk_student_profiles_currency',
  'chk_student_profiles_hourly_rate',
  'chk_tutor_cancellation_cutoff',
  'chk_tutor_default_hourly_rate',
  'chk_tutor_profiles_default_currency',
  'chk_vocabulary_review_count',
];

const EXPECTED_UNIQUE_CONSTRAINTS = [
  'uq_charges_id_student_currency',
  'uq_charges_lesson',
  'uq_lessons_id_student',
  'uq_payment_reports_id_student',
  'uq_payments_id_student_currency',
  'uq_payments_report',
  'uq_student_invitations_code_hash',
  'uq_users_email',
  'uq_users_google_id',
];

const EXPECTED_TRIGGERS = [
  'charge_adjustments.trg_charge_adjustments_immutable',
  'charge_adjustments.trg_charge_adjustments_no_truncate',
  'charge_adjustments.trg_charge_adjustments_validate',
  'charges.trg_charges_immutable',
  'charges.trg_charges_no_truncate',
  'lessons.trg_lessons_prevent_tutor_overlap',
  'payment_allocations.trg_payment_allocations_reject_voided',
  'payment_voids.trg_payment_voids_immutable',
  'payment_voids.trg_payment_voids_no_truncate',
  'payment_voids.trg_payment_voids_validate',
  'payments.trg_payments_immutable',
  'payments.trg_payments_no_truncate',
];

describe('database schema (migrated test database)', () => {
  let prisma: PrismaClient;

  beforeAll(() => {
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('has the native enum types with their values in order', async () => {
    const rows = await prisma.$queryRaw<{ name: string; labels: string[] }[]>`
      SELECT t.typname::text AS name, array_agg(e.enumlabel::text ORDER BY e.enumsortorder) AS labels
      FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid
      WHERE t.typnamespace = 'public'::regnamespace
      GROUP BY t.typname`;
    expect(Object.fromEntries(rows.map((r) => [r.name, r.labels]))).toEqual(EXPECTED_ENUMS);
  });

  it('has every CHECK and UNIQUE constraint of the DDL', async () => {
    const rows = await prisma.$queryRaw<{ name: string; type: string }[]>`
      SELECT conname AS name, contype::text AS type
      FROM pg_constraint
      WHERE connamespace = 'public'::regnamespace AND contype IN ('c', 'u')`;
    const names = (type: string) =>
      rows
        .filter((r) => r.type === type)
        .map((r) => r.name)
        .sort();
    expect(names('c')).toEqual(EXPECTED_CHECKS);
    expect(names('u')).toEqual(EXPECTED_UNIQUE_CONSTRAINTS);
  });

  it('has the partial unique indexes', async () => {
    const rows = await prisma.$queryRaw<{ name: string; def: string }[]>`
      SELECT indexname AS name, indexdef AS def FROM pg_indexes
      WHERE schemaname = 'public'
        AND indexname IN ('uq_lessons_single_reschedule', 'uq_student_invitations_pending_tutor_email')
      ORDER BY indexname`;
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row.def).toMatch(/^CREATE UNIQUE INDEX .* WHERE /);
    }
  });

  it('uses ON DELETE RESTRICT and ON UPDATE NO ACTION on every foreign key', async () => {
    const rows = await prisma.$queryRaw<{ name: string; onDelete: string; onUpdate: string }[]>`
      SELECT conname AS name, confdeltype::text AS "onDelete", confupdtype::text AS "onUpdate"
      FROM pg_constraint
      WHERE connamespace = 'public'::regnamespace AND contype = 'f'`;
    expect(rows).toHaveLength(26);
    expect(rows.filter((r) => r.onDelete !== 'r' || r.onUpdate !== 'a')).toEqual([]);
  });

  it('has the documented triggers', async () => {
    const rows = await prisma.$queryRaw<{ name: string }[]>`
      SELECT tgrelid::regclass::text || '.' || tgname AS name
      FROM pg_trigger WHERE NOT tgisinternal`;
    expect(rows.map((r) => r.name).sort()).toEqual(EXPECTED_TRIGGERS);
  });
});

describe('database rules (rolled-back transaction)', () => {
  const ids = {
    tutor: '00000000-0000-4000-8000-000000000001',
    student: '00000000-0000-4000-8000-000000000002',
    lesson: '00000000-0000-4000-8000-0000000000a1',
    charge: '00000000-0000-4000-8000-0000000000c1',
    payment: '00000000-0000-4000-8000-0000000000b1',
  };
  let client: pg.Client;

  /** Runs `sql` and returns the SQLSTATE it fails with; the savepoint keeps the transaction usable. */
  async function sqlState(sql: string): Promise<string | undefined> {
    await client.query('SAVEPOINT attempt');
    try {
      await client.query(sql);
      return undefined;
    } catch (error) {
      return (error as { code?: string }).code;
    } finally {
      await client.query('ROLLBACK TO SAVEPOINT attempt');
    }
  }

  beforeAll(async () => {
    client = new pg.Client({ connectionString });
    await client.connect();
    await client.query('BEGIN');
    await client.query(`
      INSERT INTO users (id, email, password_hash, full_name, role) VALUES
        ('${ids.tutor}', 'tutor@test.invalid', 'hash', 'Tutor', 'tutor'),
        ('${ids.student}', 'student@test.invalid', 'hash', 'Student', 'student');
      INSERT INTO tutor_profiles (user_id) VALUES ('${ids.tutor}');
      INSERT INTO student_profiles (user_id, tutor_id, target_language, hourly_rate)
        VALUES ('${ids.student}', '${ids.tutor}', 'Spanish', 20);
      INSERT INTO lessons (id, student_id, start_time, status, paid_cancellation_cutoff_hours)
        VALUES ('${ids.lesson}', '${ids.student}', '2026-12-01T10:00:00Z', 'completed', 24);
      INSERT INTO charges (id, lesson_id, student_id, charge_type, amount_due, currency)
        VALUES ('${ids.charge}', '${ids.lesson}', '${ids.student}', 'completed_lesson', 20, 'USD');
      INSERT INTO payments (id, student_id, verified_amount, currency, verified_by_tutor_id)
        VALUES ('${ids.payment}', '${ids.student}', 50, 'USD', '${ids.tutor}');
      INSERT INTO payment_allocations (payment_id, charge_id, student_id, currency, amount_applied)
        VALUES ('${ids.payment}', '${ids.charge}', '${ids.student}', 'USD', 20);
    `);
  });

  afterAll(async () => {
    await client.query('ROLLBACK');
    await client.end();
  });

  it('rejects an overlapping lesson for the same tutor with 23P01', async () => {
    expect(
      await sqlState(`
        INSERT INTO lessons (student_id, start_time, paid_cancellation_cutoff_hours)
        VALUES ('${ids.student}', '2026-12-01T10:30:00Z', 24)`),
    ).toBe('23P01');
  });

  it('allows a back-to-back lesson ([start, end) intervals)', async () => {
    expect(
      await sqlState(`
        INSERT INTO lessons (student_id, start_time, paid_cancellation_cutoff_hours)
        VALUES ('${ids.student}', '2026-12-01T11:00:00Z', 24)`),
    ).toBeUndefined();
  });

  it('rejects a value outside an enum', async () => {
    expect(
      await sqlState(`UPDATE lessons SET status = 'finished' WHERE id = '${ids.lesson}'`),
    ).toBe('22P02');
  });

  it('keeps charges and payments append-only (55000)', async () => {
    expect(await sqlState(`UPDATE charges SET amount_due = 1 WHERE id = '${ids.charge}'`)).toBe(
      '55000',
    );
    expect(await sqlState(`DELETE FROM payments WHERE id = '${ids.payment}'`)).toBe('55000');
  });

  it('rejects an adjustment that would make the net charge negative (23514)', async () => {
    expect(
      await sqlState(`
        INSERT INTO charge_adjustments (charge_id, adjustment_type, amount_delta, reason, created_by_tutor_id)
        VALUES ('${ids.charge}', 'correction', -25, 'test', '${ids.tutor}')`),
    ).toBe('23514');
  });

  it('rejects voiding a payment that still has allocations (23514)', async () => {
    expect(
      await sqlState(`
        INSERT INTO payment_voids (payment_id, reason, voided_by_tutor_id)
        VALUES ('${ids.payment}', 'test', '${ids.tutor}')`),
    ).toBe('23514');
  });
});
