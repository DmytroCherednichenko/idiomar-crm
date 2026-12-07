import { randomUUID } from 'node:crypto';
import {
  Charge,
  ChargeType,
  Lesson,
  LessonStatus,
  Prisma,
  PrismaClient,
  StudentProfile,
  TutorProfile,
  User,
} from '../../src/generated/prisma/client.js';

/**
 * Test data factories: valid rows with sensible defaults, overridable per test.
 * Each accepts a PrismaClient or a transaction client (`tx` inside `$transaction`).
 * Related rows are created when not passed (a lesson without a student gets a new
 * student and tutor), and documented rules are followed so tests can't build
 * impossible data by accident.
 */

export type Db = PrismaClient | Prisma.TransactionClient;

export interface TestTutor {
  id: string;
  user: User;
  profile: TutorProfile;
}

export interface TestStudent {
  id: string;
  user: User;
  profile: StudentProfile;
  tutor: TestTutor;
}

export interface TestLesson extends Lesson {
  student: TestStudent;
}

export interface TestCharge extends Charge {
  lesson: TestLesson;
}

function uniqueEmail(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}@test.invalid`;
}

// Lessons get distinct 2-hour slots so the tutor-overlap trigger never fires by accident.
// Completed lessons go in the past (they can only be completed after they end),
// other lessons in the future.
let slot = 0;
function nextSlot(status: LessonStatus): Date {
  slot += 1;
  const base = status === 'completed' ? Date.UTC(2025, 0, 1, 8) : Date.UTC(2030, 0, 1, 8);
  return new Date(base + slot * 2 * 60 * 60 * 1000);
}

export async function createTutor(
  db: Db,
  overrides: {
    fullName?: string;
    email?: string;
    timezone?: string;
    defaultHourlyRate?: Prisma.Decimal | number | string;
    paidCancellationCutoffHours?: number;
  } = {},
): Promise<TestTutor> {
  const user = await db.user.create({
    data: {
      email: overrides.email ?? uniqueEmail('tutor'),
      passwordHash: 'not-a-real-hash',
      fullName: overrides.fullName ?? 'Test Tutor',
      role: 'tutor',
      timezone: overrides.timezone ?? 'America/Argentina/Buenos_Aires',
    },
  });
  const profile = await db.tutorProfile.create({
    data: {
      userId: user.id,
      defaultHourlyRate: overrides.defaultHourlyRate,
      paidCancellationCutoffHours: overrides.paidCancellationCutoffHours,
    },
  });
  return { id: user.id, user, profile };
}

export async function createStudent(
  db: Db,
  overrides: {
    tutor?: TestTutor;
    fullName?: string;
    email?: string;
    hourlyRate?: Prisma.Decimal | number | string;
    targetLanguage?: string;
    cefrLevel?: StudentProfile['cefrLevel'];
    status?: StudentProfile['status'];
  } = {},
): Promise<TestStudent> {
  const tutor = overrides.tutor ?? (await createTutor(db));
  const user = await db.user.create({
    data: {
      email: overrides.email ?? uniqueEmail('student'),
      passwordHash: 'not-a-real-hash',
      fullName: overrides.fullName ?? 'Test Student',
      role: 'student',
    },
  });
  const profile = await db.studentProfile.create({
    data: {
      userId: user.id,
      tutorId: tutor.id,
      targetLanguage: overrides.targetLanguage ?? 'Spanish',
      cefrLevel: overrides.cefrLevel,
      hourlyRate: overrides.hourlyRate ?? 20,
      status: overrides.status,
    },
  });
  return { id: user.id, user, profile, tutor };
}

export async function createLesson(
  db: Db,
  overrides: {
    student?: TestStudent;
    status?: LessonStatus;
    startTime?: Date;
    durationMinutes?: number;
    canceledBy?: User;
    cancellationReason?: string;
    rescheduledFrom?: Lesson;
    meetingUrl?: string;
    lessonSummary?: string;
  } = {},
): Promise<TestLesson> {
  const student = overrides.student ?? (await createStudent(db));
  const status = overrides.status ?? 'scheduled';
  const startTime = overrides.startTime ?? nextSlot(status);
  // A cancellation must carry its audit fields (chk_lessons_cancellation_audit).
  const cancellation =
    status === 'canceled'
      ? {
          canceledAt: new Date(startTime.getTime() - 60 * 60 * 1000),
          canceledByUserId: (overrides.canceledBy ?? student.user).id,
          cancellationReason: overrides.cancellationReason ?? 'Canceled in test',
        }
      : {};
  const lesson = await db.lesson.create({
    data: {
      studentId: student.id,
      startTime,
      durationMinutes: overrides.durationMinutes,
      status,
      // Copied from the tutor at booking, as the spec requires.
      paidCancellationCutoffHours: student.tutor.profile.paidCancellationCutoffHours,
      rescheduledFromLessonId: overrides.rescheduledFrom?.id,
      meetingUrl: overrides.meetingUrl,
      lessonSummary: overrides.lessonSummary,
      ...cancellation,
    },
  });
  return { ...lesson, student };
}

/**
 * The full price of a lesson: hourly_rate × duration_minutes / 60, rounded to cents
 * (half up). The spec does not yet fix the rounding rule; #26 should decide it.
 */
export function lessonPrice(hourlyRate: Prisma.Decimal, durationMinutes: number): Prisma.Decimal {
  return hourlyRate.mul(durationMinutes).div(60).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export async function createCharge(
  db: Db,
  overrides: {
    lesson?: TestLesson;
    chargeType?: ChargeType;
    amountDue?: Prisma.Decimal | number | string;
    chargedAt?: Date;
  } = {},
): Promise<TestCharge> {
  const lesson = overrides.lesson ?? (await createLesson(db, { status: 'completed' }));
  const chargeType: ChargeType =
    overrides.chargeType ??
    (lesson.status === 'canceled' ? 'late_cancellation' : 'completed_lesson');
  // Snapshot of the student's current rate, as at charge creation.
  const amountDue =
    overrides.amountDue ?? lessonPrice(lesson.student.profile.hourlyRate, lesson.durationMinutes);
  if (new Prisma.Decimal(amountDue).lte(0)) {
    throw new Error('A charge needs a positive amount; a lesson priced at 0 creates no charge.');
  }
  const charge = await db.charge.create({
    data: {
      lessonId: lesson.id,
      studentId: lesson.studentId,
      chargeType,
      amountDue,
      currency: lesson.student.profile.currency,
      chargedAt: overrides.chargedAt,
    },
  });
  return { ...charge, lesson };
}
