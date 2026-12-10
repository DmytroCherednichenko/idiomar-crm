import { createHash } from 'node:crypto';
import { lessonPrice } from '../features/billing/charges/lesson-price.js';
import { HomeworkStatus, MasteryStatus, Prisma } from '../generated/prisma/client.js';
import { BillingLedger } from './billing-ledger.js';
import {
  CANCELLATION_REASONS,
  HOMEWORK,
  HOMEWORK_FEEDBACK,
  HOMEWORK_SUBMISSIONS,
  LEARNING_GOALS,
  LESSON_SUMMARIES,
  PAYMENT_METHODS,
  VOCABULARY,
} from './content.js';
import { Duration, RATE_RAISE_WEEKS_AGO, StudentPlan, TutorPlan } from './plans.js';
import { Random } from './random.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const CURRENCY = 'USD';

/** Lesson start hours in UTC: 8:00 to 18:00 in Buenos Aires (UTC−3), two hours apart. */
const BLOCK_HOURS_UTC = [11, 13, 15, 17, 19, 21];
/** Monday to Saturday hold the weekly lessons; Sunday is kept free for rescheduled ones. */
const WEEKLY_DAYS = 6;
const SUNDAY = 6;
const WEEKS_AHEAD = 4;

export interface SeedRows {
  users: Prisma.UserCreateManyInput[];
  tutorProfiles: Prisma.TutorProfileCreateManyInput[];
  studentProfiles: Prisma.StudentProfileCreateManyInput[];
  invitations: Prisma.StudentInvitationCreateManyInput[];
  lessons: Prisma.LessonCreateManyInput[];
  homework: Prisma.HomeworkCreateManyInput[];
  vocabulary: Prisma.VocabularyItemCreateManyInput[];
  charges: Prisma.ChargeCreateManyInput[];
  adjustments: Prisma.ChargeAdjustmentCreateManyInput[];
  paymentReports: Prisma.PaymentReportCreateManyInput[];
  payments: Prisma.PaymentCreateManyInput[];
  paymentVoids: Prisma.PaymentVoidCreateManyInput[];
  allocations: Prisma.PaymentAllocationCreateManyInput[];
  billingAccounts: Prisma.StudentBillingAccountCreateManyInput[];
}

export function emptyRows(): SeedRows {
  return {
    users: [],
    tutorProfiles: [],
    studentProfiles: [],
    invitations: [],
    lessons: [],
    homework: [],
    vocabulary: [],
    charges: [],
    adjustments: [],
    paymentReports: [],
    payments: [],
    paymentVoids: [],
    allocations: [],
    billingAccounts: [],
  };
}

const usd = (value: number | Prisma.Decimal) => new Prisma.Decimal(value);
const minDate = (a: Date, b: Date) => (a < b ? a : b);
const maxDate = (a: Date, b: Date) => (a > b ? a : b);
const dateOnly = (d: Date) =>
  new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));

function startOfWeekUtc(now: Date): Date {
  const d = dateOnly(now);
  const daysSinceMonday = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - daysSinceMonday * DAY);
}

function codeHash(rng: Random): string {
  return createHash('sha256').update(rng.hex(16)).digest('hex');
}

interface Context {
  rng: Random;
  now: Date;
  /** Monday 00:00 UTC of the current week; all schedules are relative to it. */
  weekStart: Date;
  passwordHash: string;
  rows: SeedRows;
}

/**
 * Builds every row for the given tutors, relative to `now`. Pure apart from the input
 * random source: the same plans, `now` and seed give the same rows, including ids.
 */
export function buildRows(
  tutors: TutorPlan[],
  options: { now: Date; rng: Random; passwordHash: string },
): SeedRows {
  const ctx: Context = {
    rng: options.rng,
    now: options.now,
    weekStart: startOfWeekUtc(options.now),
    passwordHash: options.passwordHash,
    rows: emptyRows(),
  };
  const tutorIds = new Map<string, string>();
  for (const tutor of tutors) tutorIds.set(tutor.key, buildTutor(ctx, tutor));
  // A student invited by two tutors: accepting one invitation supersedes the other.
  const showcase = tutors.find((t) => t.showcaseInvitations);
  const other = tutors.find((t) => t !== showcase);
  if (showcase && other) {
    const invited = ctx.rows.invitations.find(
      (i) => i.tutorId === tutorIds.get(showcase.key) && i.status === 'accepted',
    );
    if (invited?.acceptedAt) {
      const createdAt = new Date(new Date(invited.acceptedAt).getTime() - 20 * HOUR);
      ctx.rows.invitations.push({
        id: ctx.rng.uuid(),
        tutorId: tutorIds.get(other.key)!,
        inviteeEmail: invited.inviteeEmail,
        codeHash: codeHash(ctx.rng),
        targetLanguage: other.language,
        hourlyRate: other.defaultRate,
        currency: CURRENCY,
        status: 'superseded',
        createdAt,
        expiresAt: new Date(createdAt.getTime() + 48 * HOUR),
        updatedAt: invited.acceptedAt,
      });
    }
  }
  return ctx.rows;
}

function buildTutor(ctx: Context, plan: TutorPlan): string {
  const rng = ctx.rng.fork(plan.key);
  const tutorId = rng.uuid();
  const createdAt = new Date(ctx.weekStart.getTime() - 60 * WEEK);
  ctx.rows.users.push({
    id: tutorId,
    email: plan.email,
    passwordHash: ctx.passwordHash,
    authProvider: 'local',
    fullName: plan.fullName,
    role: 'tutor',
    timezone: plan.timezone,
    createdAt,
    updatedAt: createdAt,
  });
  ctx.rows.tutorProfiles.push({
    userId: tutorId,
    bio: plan.bio,
    defaultHourlyRate: plan.defaultRate,
    defaultCurrency: CURRENCY,
    paymentInstructions: plan.paymentInstructions,
    paidCancellationCutoffHours: plan.cutoffHours,
  });

  const schedule = new TutorSchedule(plan.students, rng.fork('slots'));
  for (const [index, student] of plan.students.entries()) {
    buildStudent(ctx, plan, tutorId, student, schedule, rng.fork(`student-${index}`));
  }
  if (plan.showcaseInvitations) buildShowcaseInvitations(ctx, plan, tutorId, rng.fork('invites'));
  return tutorId;
}

/** Assigns each student fixed weekly blocks and tracks busy times so lessons never overlap. */
class TutorSchedule {
  readonly slots = new Map<StudentPlan, { day: number; block: number }[]>();
  private readonly busy = new Set<number>();

  constructor(students: StudentPlan[], rng: Random) {
    const free = rng.shuffle(
      Array.from({ length: WEEKLY_DAYS * BLOCK_HOURS_UTC.length }, (_, i) => ({
        day: i % WEEKLY_DAYS,
        block: Math.floor(i / WEEKLY_DAYS),
      })),
    );
    for (const student of students) {
      const wanted = Math.min(student.lessonsPerWeek, free.length);
      if (wanted === 0) throw new Error('The tutor has no free weekly blocks left for a student');
      // Two lessons a week go on different days.
      const first = free.shift()!;
      const picked = [first];
      if (wanted === 2) {
        const second = free.findIndex((s) => s.day !== first.day);
        if (second >= 0) picked.push(...free.splice(second, 1));
      }
      this.slots.set(student, picked);
    }
  }

  /** A free Sunday block in the given week, for a rescheduled lesson, or null. */
  // Blocks are two hours apart and lessons last at most two hours, so a free block start
  // means a free interval.
  makeupSlot(weekStart: Date, rng: Random): Date | null {
    for (const hour of rng.shuffle(BLOCK_HOURS_UTC)) {
      const start = new Date(weekStart.getTime() + SUNDAY * DAY + hour * HOUR);
      if (!this.busy.has(start.getTime())) return start;
    }
    return null;
  }

  reserve(start: Date): void {
    this.busy.add(start.getTime());
  }
}

type BillingEvent =
  | { at: Date; kind: 'charge'; chargeId: string; amount: Prisma.Decimal }
  | {
      at: Date;
      kind: 'adjustment';
      chargeId: string;
      type: 'correction' | 'reversal';
      delta?: Prisma.Decimal;
      reason: string;
    }
  | { at: Date; kind: 'pay'; style: 'prepaid' | 'outstanding' };

function buildStudent(
  ctx: Context,
  tutor: TutorPlan,
  tutorId: string,
  plan: StudentPlan,
  schedule: TutorSchedule,
  rng: Random,
): void {
  const { rows, now, weekStart } = ctx;
  const studentId = rng.uuid();
  const joinedAt = new Date(weekStart.getTime() - plan.joinedWeeksAgo * WEEK - 3 * DAY + 14 * HOUR);
  const archivedAt =
    plan.archivedWeeksAgo === undefined
      ? null
      : new Date(weekStart.getTime() - plan.archivedWeeksAgo * WEEK);
  const raiseAt = new Date(weekStart.getTime() - RATE_RAISE_WEEKS_AGO * WEEK);
  const rateAt = (at: Date) =>
    usd(plan.previousRate !== undefined && at < raiseAt ? plan.previousRate : plan.rate);

  rows.users.push({
    id: studentId,
    email: plan.email,
    passwordHash: ctx.passwordHash,
    authProvider: 'local',
    fullName: `${plan.firstName} ${plan.lastName}`,
    role: 'student',
    timezone: plan.timezone,
    createdAt: joinedAt,
    updatedAt: joinedAt,
  });
  rows.studentProfiles.push({
    userId: studentId,
    tutorId,
    targetLanguage: tutor.language,
    cefrLevel: plan.level,
    hourlyRate: plan.rate,
    currency: CURRENCY,
    learningGoals: rng.pick(LEARNING_GOALS[tutor.language]),
    status: archivedAt ? 'archived' : 'active',
  });
  // Every student joined through an invitation they accepted.
  const invitedAt = new Date(joinedAt.getTime() - rng.int(2, 30) * HOUR);
  rows.invitations.push({
    id: rng.uuid(),
    tutorId,
    inviteeEmail: plan.email,
    codeHash: codeHash(rng),
    targetLanguage: tutor.language,
    hourlyRate: rateAt(joinedAt),
    currency: CURRENCY,
    status: 'accepted',
    createdAt: invitedAt,
    expiresAt: new Date(invitedAt.getTime() + 48 * HOUR),
    acceptedByUserId: studentId,
    acceptedAt: joinedAt,
    updatedAt: joinedAt,
  });

  const meetingUrl = `https://meet.example.com/${rng.hex(5)}`;
  const vocabulary = rng.shuffle(VOCABULARY[tutor.language]);
  const events: BillingEvent[] = [];
  let chargeCount = 0;

  const addCharge = (
    lessonId: string,
    at: Date,
    type: 'completed_lesson' | 'late_cancellation',
    duration: Duration,
  ) => {
    const amount = lessonPrice(rateAt(at), duration);
    if (amount.lte(0)) return; // a $0 rate creates no charge
    const chargeId = rng.uuid();
    rows.charges.push({
      id: chargeId,
      lessonId,
      studentId,
      chargeType: type,
      amountDue: amount,
      currency: CURRENCY,
      chargedAt: at,
    });
    events.push({ at, kind: 'charge', chargeId, amount });
    chargeCount += 1;
    const adjustAt = new Date(at.getTime() + 3 * HOUR);
    if (adjustAt > now) return;
    if (plan.showcase.includes('adjustments')) {
      if (chargeCount === 3) {
        events.push({
          at: adjustAt,
          kind: 'adjustment',
          chargeId,
          type: 'correction',
          delta: amount.div(4).toDecimalPlaces(2).neg(),
          reason: 'The lesson started 15 minutes late because of my connection.',
        });
      } else if (chargeCount === 6) {
        events.push({
          at: adjustAt,
          kind: 'adjustment',
          chargeId,
          type: 'reversal',
          reason: 'Charged by mistake: the lesson was cut short by a power outage.',
        });
      } else if (chargeCount === 9) {
        events.push({
          at: adjustAt,
          kind: 'adjustment',
          chargeId,
          type: 'correction',
          delta: lessonPrice(rateAt(at), 30),
          reason: 'Extended by 30 minutes at the student’s request.',
        });
      }
    } else if (rng.chance(tutor.randomCorrectionRate)) {
      events.push({
        at: adjustAt,
        kind: 'adjustment',
        chargeId,
        type: 'correction',
        delta: usd(-2),
        reason: 'Small discount: audio problems during the lesson.',
      });
    }
  };

  const completeLesson = (lessonId: string, start: Date, duration: Duration) => {
    const end = new Date(start.getTime() + duration * MINUTE);
    const chargedAt = minDate(new Date(end.getTime() + rng.int(5, 120) * MINUTE), now);
    addCharge(lessonId, chargedAt, 'completed_lesson', duration);
    buildHomework(ctx, rng, tutor, studentId, lessonId, end);
    for (let n = rng.int(0, 4); n > 0 && vocabulary.length > 0; n--) {
      buildVocabulary(ctx, rng, studentId, lessonId, end, vocabulary.shift()!);
    }
  };

  // Weekly lessons from the week after joining until archiving, or a few weeks ahead.
  const lastWeek = archivedAt ? -plan.archivedWeeksAgo! - 1 : WEEKS_AHEAD;
  for (let week = -plan.joinedWeeksAgo; week <= lastWeek; week++) {
    const thisWeek = new Date(weekStart.getTime() + week * WEEK);
    for (const slot of schedule.slots.get(plan)!) {
      const start = new Date(
        thisWeek.getTime() + slot.day * DAY + BLOCK_HOURS_UTC[slot.block] * HOUR,
      );
      if (start <= joinedAt || rng.chance(0.06)) continue; // before joining, or a holiday
      const duration = plan.duration;
      const end = new Date(start.getTime() + duration * MINUTE);
      const lessonId = rng.uuid();
      const base = {
        id: lessonId,
        studentId,
        startTime: start,
        durationMinutes: duration,
        paidCancellationCutoffHours: tutor.cutoffHours,
        meetingUrl,
        createdAt: maxDate(joinedAt, new Date(start.getTime() - 14 * DAY)),
      };
      schedule.reserve(start);

      if (start > now) {
        // Upcoming: a student sometimes cancels well in advance.
        if (start.getTime() - now.getTime() > 2 * DAY && rng.chance(0.05)) {
          rows.lessons.push({
            ...base,
            status: 'canceled',
            canceledAt: new Date(now.getTime() - rng.int(1, 12) * HOUR),
            canceledByUserId: studentId,
            cancellationReason: rng.pick(CANCELLATION_REASONS.student),
          });
        } else {
          rows.lessons.push({ ...base, status: 'scheduled' });
        }
        continue;
      }

      const roll = rng.next();
      if (roll < 0.12) {
        // Canceled by the tutor (never charged) or by the student (charged when late).
        const byTutor = roll < 0.04;
        const late = !byTutor && rng.chance(0.35);
        const canceledAt = late
          ? new Date(start.getTime() - rng.int(1, Math.max(1, tutor.cutoffHours - 1)) * HOUR)
          : new Date(start.getTime() - (tutor.cutoffHours + rng.int(12, 60)) * HOUR);
        if (canceledAt < base.createdAt) base.createdAt = new Date(canceledAt.getTime() - DAY);
        rows.lessons.push({
          ...base,
          status: 'canceled',
          canceledAt,
          canceledByUserId: byTutor ? tutorId : studentId,
          cancellationReason: rng.pick(
            byTutor ? CANCELLATION_REASONS.tutor : CANCELLATION_REASONS.student,
          ),
        });
        if (late) addCharge(lessonId, canceledAt, 'late_cancellation', duration);
        // Some cancellations are reschedules to the Sunday of the same week.
        const makeup = rng.chance(0.45) ? schedule.makeupSlot(thisWeek, rng) : null;
        if (makeup) {
          schedule.reserve(makeup);
          const makeupId = rng.uuid();
          const done = new Date(makeup.getTime() + duration * MINUTE) <= now;
          rows.lessons.push({
            ...base,
            id: makeupId,
            startTime: makeup,
            rescheduledFromLessonId: lessonId,
            status: done ? 'completed' : 'scheduled',
            lessonSummary: done ? rng.pick(LESSON_SUMMARIES[tutor.language]) : null,
            createdAt: canceledAt,
          });
          if (done) completeLesson(makeupId, makeup, duration);
        }
        continue;
      }

      // Recently finished lessons are sometimes not marked as completed yet.
      if (end > now || (now.getTime() - end.getTime() < 36 * HOUR && rng.chance(0.4))) {
        rows.lessons.push({ ...base, status: 'scheduled' });
        continue;
      }
      rows.lessons.push({
        ...base,
        status: 'completed',
        lessonSummary: rng.pick(LESSON_SUMMARIES[tutor.language]),
      });
      completeLesson(lessonId, start, duration);
    }
  }

  buildPayments(ctx, rng, tutorId, studentId, plan, joinedAt, archivedAt, events, rateAt);
}

function buildHomework(
  ctx: Context,
  rng: Random,
  tutor: TutorPlan,
  studentId: string,
  lessonId: string,
  lessonEnd: Date,
): void {
  if (!rng.chance(0.5)) return;
  const { now } = ctx;
  const task = rng.pick(HOMEWORK[tutor.language]);
  const createdAt = minDate(new Date(lessonEnd.getTime() + 10 * MINUTE), now);
  const dueDate = dateOnly(new Date(lessonEnd.getTime() + rng.int(3, 6) * DAY));
  const ageDays = (now.getTime() - dueDate.getTime()) / DAY;
  let status: HomeworkStatus;
  const roll = rng.next();
  if (ageDays > 10) status = roll < 0.8 ? 'reviewed' : 'pending';
  else status = roll < 0.4 ? 'pending' : roll < 0.75 ? 'submitted' : 'reviewed';

  let submittedAt: Date | null = null;
  let reviewedAt: Date | null = null;
  if (status !== 'pending') {
    submittedAt = new Date(dueDate.getTime() - rng.int(-12, 48) * HOUR);
    submittedAt = minDate(maxDate(submittedAt, new Date(createdAt.getTime() + HOUR)), now);
    if (submittedAt.getTime() >= now.getTime()) status = 'pending';
  }
  if (status === 'reviewed' && submittedAt) {
    reviewedAt = minDate(new Date(submittedAt.getTime() + rng.int(2, 48) * HOUR), now);
  }
  if (status === 'pending') submittedAt = null;
  ctx.rows.homework.push({
    id: rng.uuid(),
    lessonId,
    studentId,
    title: task.title,
    instructions: task.instructions,
    dueDate,
    status,
    studentSubmission: submittedAt ? rng.pick(HOMEWORK_SUBMISSIONS) : null,
    teacherFeedback: reviewedAt ? rng.pick(HOMEWORK_FEEDBACK) : null,
    submittedAt,
    reviewedAt,
    createdAt,
  });
}

function buildVocabulary(
  ctx: Context,
  rng: Random,
  studentId: string,
  lessonId: string,
  lessonEnd: Date,
  entry: (typeof VOCABULARY)['English'][number],
): void {
  const ageWeeks = (ctx.now.getTime() - lessonEnd.getTime()) / WEEK;
  const roll = rng.next();
  const [mastered, learning] = ageWeeks > 12 ? [0.6, 0.9] : ageWeeks > 4 ? [0.3, 0.8] : [0.05, 0.4];
  const masteryStatus: MasteryStatus =
    roll < mastered ? 'mastered' : roll < learning ? 'learning' : 'new';
  ctx.rows.vocabulary.push({
    id: rng.uuid(),
    studentId,
    lessonId,
    term: entry.term,
    translation: entry.translation,
    contextSentence: entry.context,
    category: entry.category,
    masteryStatus,
    reviewCount:
      masteryStatus === 'new' ? 0 : masteryStatus === 'learning' ? rng.int(1, 6) : rng.int(4, 15),
    createdAt: minDate(lessonEnd, ctx.now),
  });
}

/**
 * Replays the student's billing in time order: charges and adjustments from the lessons,
 * plus payment decisions from the payer style, through the FIFO ledger. Writes payments,
 * reports, voids, adjustments, the final allocations and the credit cache.
 */
function buildPayments(
  ctx: Context,
  rng: Random,
  tutorId: string,
  studentId: string,
  plan: StudentPlan,
  joinedAt: Date,
  archivedAt: Date | null,
  events: BillingEvent[],
  rateAt: (at: Date) => Prisma.Decimal,
): void {
  const { rows, now } = ctx;
  if (plan.payer === 'free') return;

  // Payment decision points: regular ones while the student takes lessons (a debtor
  // stops seven weeks ago), plus a final settlement two weeks after archiving.
  const lastRegular =
    plan.payer === 'stopped-paying'
      ? new Date(now.getTime() - 7 * WEEK)
      : minDate(archivedAt ?? now, now);
  if (plan.payer === 'prepaid' || plan.payer === 'monthly') {
    const style = plan.payer === 'prepaid' ? 'prepaid' : 'outstanding';
    if (plan.payer === 'prepaid')
      events.push({ at: new Date(joinedAt.getTime() + DAY), kind: 'pay', style });
    for (let month = 1; ; month++) {
      const at = new Date(
        Date.UTC(
          joinedAt.getUTCFullYear(),
          joinedAt.getUTCMonth() + month,
          rng.int(1, 4),
          rng.int(12, 22),
        ),
      );
      if (at > lastRegular) break;
      events.push({ at, kind: 'pay', style });
    }
  } else {
    let at = new Date(joinedAt.getTime() + 2 * WEEK + rng.int(0, 48) * HOUR);
    for (; at <= lastRegular; at = new Date(at.getTime() + 2 * WEEK + rng.int(-24, 24) * HOUR)) {
      events.push({ at, kind: 'pay', style: 'outstanding' });
    }
  }
  if (archivedAt && plan.payer !== 'stopped-paying') {
    events.push({
      at: minDate(new Date(archivedAt.getTime() + 2 * WEEK), now),
      kind: 'pay',
      style: 'outstanding',
    });
  }
  events.sort((a, b) => a.at.getTime() - b.at.getTime());

  const ledger = new BillingLedger();
  const method = rng.pick(PAYMENT_METHODS);
  let paymentCount = 0;
  let lastEvent = joinedAt;
  const monthlyCost = lessonPrice(rateAt(now), plan.duration).mul(plan.lessonsPerWeek * 4);

  const recordPayment = (
    at: Date,
    amount: Prisma.Decimal,
    options: { report?: boolean; note?: string } = {},
  ) => {
    const paymentId = rng.uuid();
    let reportId: string | null = null;
    if (options.report ?? rng.chance(plan.reportShare)) {
      reportId = rng.uuid();
      rows.paymentReports.push({
        id: reportId,
        studentId,
        reportedAmount: rng.chance(0.85) ? amount : null,
        reportedCurrency: CURRENCY,
        paymentMethod: method,
        studentNote: rng.chance(0.5) ? 'Sent! Let me know if it arrived.' : null,
        status: 'recorded',
        createdAt: new Date(at.getTime() - rng.int(2, 40) * HOUR),
        resolvedAt: at,
        resolvedByTutorId: tutorId,
      });
    }
    rows.payments.push({
      id: paymentId,
      studentId,
      paymentReportId: reportId,
      verifiedAmount: amount,
      currency: CURRENCY,
      paymentMethod: rng.chance(0.9) ? method : rng.pick(PAYMENT_METHODS),
      verifiedByTutorId: tutorId,
      verifiedAt: at,
      tutorNote: options.note ?? null,
    });
    ledger.addPayment(paymentId, at, amount);
    return paymentId;
  };

  for (const event of events) {
    lastEvent = maxDate(lastEvent, event.at);
    if (event.kind === 'charge') {
      ledger.addCharge(event.chargeId, event.at, event.amount);
      continue;
    }
    if (event.kind === 'adjustment') {
      const delta =
        event.type === 'reversal' ? ledger.netAmount(event.chargeId).neg() : event.delta!;
      if (delta.eq(0)) continue;
      ledger.adjust(event.chargeId, event.at, delta);
      rows.adjustments.push({
        id: rng.uuid(),
        chargeId: event.chargeId,
        adjustmentType: event.type,
        amountDelta: delta,
        reason: event.reason,
        createdByTutorId: tutorId,
        createdAt: event.at,
      });
      continue;
    }
    // The student with a pending report has not been paid for the last two weeks, so the
    // report is for a real balance whatever the reference date.
    if (plan.showcase.includes('pending-report') && now.getTime() - event.at.getTime() < 16 * DAY) {
      continue;
    }
    // A prepaid student tops up next month's lessons minus the credit left, rounded up to $10.
    const amount =
      event.style === 'prepaid'
        ? monthlyCost.sub(ledger.credit()).div(10).ceil().mul(10)
        : ledger.outstanding();
    if (amount.lte(0)) continue;
    paymentCount += 1;

    if (
      plan.showcase.includes('voided-payment') &&
      paymentCount === 3 &&
      event.at.getTime() + 2 * DAY < now.getTime()
    ) {
      // Typed with an extra zero, voided the next day, then recorded correctly.
      const wrong = recordPayment(event.at, amount.mul(10), { report: false });
      const voidAt = new Date(event.at.getTime() + 26 * HOUR);
      ledger.void(wrong, voidAt);
      rows.paymentVoids.push({
        paymentId: wrong,
        reason: `Amount entered with an extra zero; the student sent $${amount.toFixed(2)}.`,
        voidedByTutorId: tutorId,
        voidedAt: voidAt,
      });
      recordPayment(new Date(voidAt.getTime() + 2 * MINUTE), amount, {
        report: false,
        note: 'Replaces the voided payment.',
      });
      continue;
    }
    if (plan.showcase.includes('dismissed-report') && paymentCount === 4) {
      // A few days earlier the student reported a transfer that never arrived.
      const reportedAt = new Date(event.at.getTime() - 4 * DAY);
      rows.paymentReports.push({
        id: rng.uuid(),
        studentId,
        reportedAmount: amount,
        reportedCurrency: CURRENCY,
        paymentMethod: method,
        studentNote: 'Paid the last two weeks.',
        status: 'dismissed',
        createdAt: reportedAt,
        resolvedAt: new Date(reportedAt.getTime() + DAY),
        resolvedByTutorId: tutorId,
        tutorNote: 'No transfer received; the student will check with the bank.',
      });
      recordPayment(event.at, amount, { report: false });
      continue;
    }
    recordPayment(event.at, amount);
  }

  if (plan.showcase.includes('pending-report')) {
    // Reported yesterday and still waiting for the tutor.
    rows.paymentReports.push({
      id: rng.uuid(),
      studentId,
      reportedAmount: ledger.outstanding().gt(0) ? ledger.outstanding() : null,
      reportedCurrency: CURRENCY,
      paymentMethod: method,
      studentNote: 'Transferred the balance, thanks!',
      status: 'pending',
      createdAt: new Date(now.getTime() - 20 * HOUR),
    });
  }

  for (const allocation of ledger.allocations()) {
    rows.allocations.push({
      ...allocation,
      studentId,
      currency: CURRENCY,
      updatedAt: allocation.allocatedAt,
    });
  }
  rows.billingAccounts.push({
    studentId,
    currency: CURRENCY,
    unallocatedCredit: ledger.credit(),
    updatedAt: lastEvent,
  });
}

function buildShowcaseInvitations(
  ctx: Context,
  plan: TutorPlan,
  tutorId: string,
  rng: Random,
): void {
  const { now } = ctx;
  const make = (
    email: string,
    status: 'pending' | 'expired' | 'revoked',
    createdAt: Date,
    updatedAt: Date,
  ) => ({
    id: rng.uuid(),
    tutorId,
    inviteeEmail: email,
    codeHash: codeHash(rng),
    targetLanguage: plan.language,
    hourlyRate: plan.defaultRate,
    currency: CURRENCY,
    status,
    createdAt,
    expiresAt: new Date(createdAt.getTime() + 48 * HOUR),
    updatedAt,
  });
  const pendingAt = new Date(now.getTime() - 5 * HOUR);
  const expiredAt = new Date(now.getTime() - 3 * WEEK);
  const revokedAt = new Date(now.getTime() - 10 * DAY);
  ctx.rows.invitations.push(
    make('new.student@example.com', 'pending', pendingAt, pendingAt),
    make('late.reply@example.com', 'expired', expiredAt, new Date(expiredAt.getTime() + 48 * HOUR)),
    make('wrong.address@example.com', 'revoked', revokedAt, new Date(revokedAt.getTime() + HOUR)),
  );
}
