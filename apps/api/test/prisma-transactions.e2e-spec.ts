import { Body, Controller, INestApplication, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { setTimeout as sleep } from 'node:timers/promises';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { Prisma } from '../src/generated/prisma/client.js';
import { getPostgresErrorCode } from '../src/prisma/postgres-error.js';
import { PrismaModule } from '../src/prisma/prisma.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Spike #5. Proves, against the migrated test database:
//  1. a trigger's SQLSTATE 23P01 reaches the HTTP client as 409 through PrismaExceptionFilter;
//  2. SELECT ... FOR UPDATE via tagged $queryRaw inside prisma.$transaction(async tx => ...)
//     serializes concurrent read-modify-write updates, and what happens without it;
//  3. how lock waits interact with Prisma's transaction timeout and with lock_timeout.

interface LessonBody {
  studentId: string;
  startTime: string;
  durationMinutes?: number;
}

/** Test-only endpoints; real lesson endpoints come with the Scheduling issues. */
@Controller('spike')
class SpikeController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('lessons')
  createLesson(@Body() body: LessonBody) {
    return this.prisma.lesson.create({
      data: {
        studentId: body.studentId,
        startTime: new Date(body.startTime),
        durationMinutes: body.durationMinutes,
        paidCancellationCutoffHours: 24,
      },
    });
  }

  @Post('lessons/raw-in-transaction')
  async createLessonInTransaction(@Body() body: LessonBody) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO lessons (student_id, start_time, paid_cancellation_cutoff_hours)
        VALUES (${body.studentId}::uuid, ${new Date(body.startTime)}, 24)`;
    });
    return { created: true };
  }
}

describe('Spike #5: Prisma transactions, FOR UPDATE and 23P01 -> 409', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const suffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
  let tutorId: string;
  let studentId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule],
      controllers: [SpikeController],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);

    const tutor = await prisma.user.create({
      data: { email: `spike-tutor-${suffix}@test.invalid`, fullName: 'Spike Tutor', role: 'tutor' },
    });
    await prisma.tutorProfile.create({ data: { userId: tutor.id } });
    const student = await prisma.user.create({
      data: {
        email: `spike-student-${suffix}@test.invalid`,
        fullName: 'Spike Student',
        role: 'student',
      },
    });
    await prisma.studentProfile.create({
      data: { userId: student.id, tutorId: tutor.id, targetLanguage: 'Spanish', hourlyRate: 20 },
    });
    tutorId = tutor.id;
    studentId = student.id;
  });

  afterAll(async () => {
    // Only deletable tables are used here (no charges or payments, which are append-only).
    await prisma.lesson.deleteMany({ where: { studentId } });
    await prisma.studentBillingAccount.deleteMany({ where: { studentId } });
    await prisma.studentProfile.delete({ where: { userId: studentId } });
    await prisma.tutorProfile.delete({ where: { userId: tutorId } });
    await prisma.user.deleteMany({ where: { id: { in: [studentId, tutorId] } } });
    await app.close();
  });

  describe('SQLSTATE 23P01 is answered with HTTP 409', () => {
    const post = (path: string, body: LessonBody) =>
      request(app.getHttpServer()).post(`/spike/${path}`).send(body);

    it('maps an overlap raised by the trigger during a model query', async () => {
      await post('lessons', { studentId, startTime: '2030-01-07T10:00:00Z' }).expect(201);

      const response = await post('lessons', {
        studentId,
        startTime: '2030-01-07T10:30:00Z',
      }).expect(409);
      // Generic message: the database detail names the conflicting lesson, which may be another student's.
      expect(response.body).toEqual({
        statusCode: 409,
        error: 'Conflict',
        message: 'The tutor already has a lesson at this time.',
      });
    });

    it('maps the same error raised by raw SQL inside an interactive transaction', async () => {
      await post('lessons/raw-in-transaction', {
        studentId,
        startTime: '2030-01-07T10:15:00Z',
      }).expect(409);
    });

    it('still accepts a back-to-back lesson', async () => {
      await post('lessons', { studentId, startTime: '2030-01-07T11:00:00Z' }).expect(201);
    });

    it('answers unmapped database errors with a plain 500 that leaks no details', async () => {
      // 25 minutes violates chk_lessons_duration (SQLSTATE 23514), which is not mapped.
      const response = await post('lessons', {
        studentId,
        startTime: '2030-01-08T10:00:00Z',
        durationMinutes: 25,
      }).expect(500);
      expect(response.body).toEqual({ statusCode: 500, message: 'Internal server error' });
    });
  });

  describe('SELECT ... FOR UPDATE inside prisma.$transaction', () => {
    const HOLD_MS = 400;

    beforeEach(async () => {
      await prisma.studentBillingAccount.upsert({
        where: { studentId_currency: { studentId, currency: 'USD' } },
        create: { studentId, currency: 'USD', unallocatedCredit: 0 },
        update: { unallocatedCredit: 0 },
      });
    });

    /** Reads the credit, waits, then writes credit + 10: the classic read-modify-write. */
    function addTenToCredit(lock: boolean) {
      return prisma.$transaction(
        async (tx) => {
          const [row] = await tx.$queryRaw<{ credit: string }[]>`
            SELECT unallocated_credit::text AS credit
            FROM student_billing_accounts
            WHERE student_id = ${studentId} AND currency = 'USD'
            ${lock ? Prisma.sql`FOR UPDATE` : Prisma.empty}`;
          const readAt = Date.now();
          await sleep(HOLD_MS);
          await tx.$executeRaw`
            UPDATE student_billing_accounts
            SET unallocated_credit = ${new Prisma.Decimal(row.credit).plus(10)}, updated_at = now()
            WHERE student_id = ${studentId} AND currency = 'USD'`;
          return readAt;
        },
        { timeout: 10_000 },
      );
    }

    async function credit(): Promise<string> {
      const account = await prisma.studentBillingAccount.findUniqueOrThrow({
        where: { studentId_currency: { studentId, currency: 'USD' } },
      });
      return account.unallocatedCredit.toFixed(2);
    }

    it('serializes two concurrent updates: the second waits for the first to commit', async () => {
      const first = addTenToCredit(true);
      await sleep(50); // let the first transaction take the lock
      const startedSecond = Date.now();
      const [, secondReadAt] = await Promise.all([first, addTenToCredit(true)]);

      expect(await credit()).toBe('20.00');
      // The second SELECT ... FOR UPDATE only returned after the first transaction committed.
      expect(secondReadAt - startedSecond).toBeGreaterThanOrEqual(HOLD_MS - 100);
    });

    it('without FOR UPDATE, the same two updates lose one of them', async () => {
      const first = addTenToCredit(false);
      await sleep(50);
      await Promise.all([first, addTenToCredit(false)]);

      // Both transactions read 0.00 and both wrote 10.00: a lost update.
      expect(await credit()).toBe('10.00');
    });
  });

  describe('waiting for a lock', () => {
    async function holdLock(ms: number) {
      await prisma.$transaction(
        async (tx) => {
          await tx.$queryRaw`
            SELECT 1 FROM student_billing_accounts
            WHERE student_id = ${studentId} AND currency = 'USD' FOR UPDATE`;
          await sleep(ms);
        },
        { timeout: 10_000 },
      );
    }

    beforeAll(async () => {
      await prisma.studentBillingAccount.upsert({
        where: { studentId_currency: { studentId, currency: 'USD' } },
        create: { studentId, currency: 'USD' },
        update: {},
      });
    });

    it("is not interrupted by Prisma's transaction timeout (the timeout fails the transaction only afterwards)", async () => {
      const holder = holdLock(1_500);
      await sleep(50);
      const started = Date.now();
      const waiter = prisma
        .$transaction(
          async (tx) => {
            await tx.$queryRaw`
              SELECT 1 FROM student_billing_accounts
              WHERE student_id = ${studentId} AND currency = 'USD' FOR UPDATE`;
          },
          { timeout: 300 },
        )
        .then(
          () => ({ code: 'none', waitedMs: Date.now() - started }),
          (error: { code?: string }) => ({ code: error.code, waitedMs: Date.now() - started }),
        );
      const [, outcome] = await Promise.all([holder, waiter]);

      expect(outcome.code).toBe('P2028'); // transaction expired...
      expect(outcome.waitedMs).toBeGreaterThan(1_000); // ...but only after waiting for the holder
    });

    it('SET LOCAL lock_timeout makes the waiting transaction fail fast with 55P03', async () => {
      const holder = holdLock(1_500);
      await sleep(50);
      const started = Date.now();
      const waiter = prisma
        .$transaction(async (tx) => {
          await tx.$executeRaw`SET LOCAL lock_timeout = '300ms'`;
          await tx.$queryRaw`
            SELECT 1 FROM student_billing_accounts
            WHERE student_id = ${studentId} AND currency = 'USD' FOR UPDATE`;
        })
        .then(
          () => ({ sqlState: 'none', waitedMs: Date.now() - started }),
          (error: unknown) => ({
            sqlState: getPostgresErrorCode(error),
            waitedMs: Date.now() - started,
          }),
        );
      const [, outcome] = await Promise.all([holder, waiter]);

      expect(outcome.sqlState).toBe('55P03'); // lock_not_available
      expect(outcome.waitedMs).toBeLessThan(1_000);
    });
  });
});
