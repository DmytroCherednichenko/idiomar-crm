import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '../src/generated/prisma/client.js';
import {
  createCharge,
  createLesson,
  createStudent,
  createTutor,
  lessonPrice,
} from './support/factories.js';

// Checks the test harness itself: the private database and the factories.

describe('test harness', () => {
  let prisma: PrismaClient;

  beforeAll(() => {
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('runs this file on its own migrated copy of the template', async () => {
    const [{ name }] = await prisma.$queryRaw<
      { name: string }[]
    >`SELECT current_database()::text AS name`;
    expect(name).toMatch(/_f_\d+_[a-z0-9]+$/);
    expect(await prisma.user.count()).toBe(0); // starts empty: other files' data is not here
    const [{ migrations }] = await prisma.$queryRaw<{ migrations: number }[]>`
      SELECT count(*)::int AS migrations FROM _prisma_migrations WHERE finished_at IS NOT NULL`;
    expect(migrations).toBeGreaterThanOrEqual(2);
  });

  it('creates a tutor and a student linked to it', async () => {
    const tutor = await createTutor(prisma, { paidCancellationCutoffHours: 12 });
    const student = await createStudent(prisma, { tutor, hourlyRate: 30 });

    expect(student.profile.tutorId).toBe(tutor.id);
    expect(student.user.role).toBe('student');
    expect(tutor.user.role).toBe('tutor');
    expect(student.profile.hourlyRate.toFixed(2)).toBe('30.00');
  });

  it('gives lessons of the same tutor non-overlapping default times', async () => {
    const student = await createStudent(prisma);
    const first = await createLesson(prisma, { student });
    const second = await createLesson(prisma, { student });
    const third = await createLesson(prisma, { student, status: 'completed' });

    expect(second.startTime.getTime()).toBeGreaterThan(first.startTime.getTime());
    expect(third.startTime.getTime()).toBeLessThan(Date.now()); // completed lessons are in the past
    expect(first.paidCancellationCutoffHours).toBe(
      student.tutor.profile.paidCancellationCutoffHours,
    );
  });

  it('fills the audit fields of a canceled lesson', async () => {
    const lesson = await createLesson(prisma, { status: 'canceled' });

    expect(lesson.canceledAt).not.toBeNull();
    expect(lesson.canceledByUserId).toBe(lesson.student.id);
    expect(lesson.cancellationReason).toBeTruthy();
  });

  it('creates a charge whose amount is a snapshot of rate × duration', async () => {
    const student = await createStudent(prisma, { hourlyRate: 25 });
    const lesson = await createLesson(prisma, {
      student,
      status: 'completed',
      durationMinutes: 45,
    });
    const charge = await createCharge(prisma, { lesson });

    expect(charge.chargeType).toBe('completed_lesson');
    expect(charge.amountDue.toFixed(2)).toBe('18.75');
    expect(charge.currency).toBe('USD');
  });

  it('uses late_cancellation for a charge on a canceled lesson', async () => {
    const charge = await createCharge(prisma, {
      lesson: await createLesson(prisma, { status: 'canceled' }),
    });
    expect(charge.chargeType).toBe('late_cancellation');
  });

  it('works inside an interactive transaction', async () => {
    const chargeId = await prisma.$transaction(async (tx) => (await createCharge(tx)).id);
    expect(await prisma.charge.count({ where: { id: chargeId } })).toBe(1);
  });

  it('rounds lesson prices half up to cents', () => {
    expect(lessonPrice(new Prisma.Decimal('33.33'), 45).toFixed(2)).toBe('25.00'); // 24.9975
    expect(lessonPrice(new Prisma.Decimal('10'), 30).toFixed(2)).toBe('5.00');
  });
});
