import { CefrLevel } from '../generated/prisma/client.js';
import {
  FIRST_NAMES_INTL,
  FIRST_NAMES_LATAM,
  LAST_NAMES_INTL,
  LAST_NAMES_LATAM,
  TIMEZONES_INTL,
  TIMEZONES_LATAM,
  TaughtLanguage,
} from './content.js';
import { Random } from './random.js';

/**
 * How a student pays (all off-platform; the tutor records each payment):
 * - prepaid: pays a round amount at the start of each month, so credit usually builds up;
 * - after-lessons: every two weeks pays exactly what is outstanding;
 * - monthly: at the start of each month pays last month's lessons;
 * - stopped-paying: pays every two weeks until seven weeks ago, then stops (a debtor);
 * - free: a $0 rate, so lessons create no charges.
 */
export type PayerStyle = 'prepaid' | 'after-lessons' | 'monthly' | 'stopped-paying' | 'free';

/** Demo situations the main tutor must show; see the e2e test that checks them. */
export type Showcase = 'adjustments' | 'voided-payment' | 'pending-report' | 'dismissed-report';

export type Duration = 30 | 60 | 90 | 120;

export interface StudentPlan {
  firstName: string;
  lastName: string;
  email: string;
  timezone: string;
  level: CefrLevel;
  /** Current rate in USD per hour. */
  rate: number;
  /** Rate before the tutor's rate increase RATE_RAISE_WEEKS_AGO, for students who joined earlier. */
  previousRate?: number;
  joinedWeeksAgo: number;
  /** Archived students stop having lessons this many weeks ago. */
  archivedWeeksAgo?: number;
  lessonsPerWeek: 1 | 2;
  duration: Duration;
  payer: PayerStyle;
  /** Share of payments that start with a payment report from the student. */
  reportShare: number;
  showcase: Showcase[];
}

export interface TutorPlan {
  key: string;
  fullName: string;
  email: string;
  language: TaughtLanguage;
  timezone: string;
  cutoffHours: number;
  defaultRate: number;
  bio: string;
  paymentInstructions: string;
  students: StudentPlan[];
  /** Pending, expired and revoked invitations, plus one superseded by another tutor's invite. */
  showcaseInvitations: boolean;
  /** Probability that a charge gets a small discount correction (load data). */
  randomCorrectionRate: number;
}

export const RATE_RAISE_WEEKS_AGO = 26;

export function emailFor(firstName: string, lastName: string, taken: Set<string>): string {
  const base = `${firstName}.${lastName}`
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z.]/g, '');
  let email = `${base}@example.com`;
  for (let n = 2; taken.has(email); n++) email = `${base}${n}@example.com`;
  taken.add(email);
  return email;
}

const DURATIONS: Duration[] = [60, 60, 60, 60, 60, 60, 90, 90, 30, 120];
const PAYERS: PayerStyle[] = ['prepaid', 'after-lessons', 'monthly'];
const LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B1', 'B2', 'B2', 'C1', 'C2'];

function student(
  rng: Random,
  language: TaughtLanguage,
  taken: Set<string>,
  plan: Partial<StudentPlan> & { joinedWeeksAgo: number },
): StudentPlan {
  // Tutors of English teach Spanish speakers; tutors of Spanish teach people from abroad.
  const latam = language === 'English';
  // Re-pick on a name already in use, so the demo never shows two identical students.
  let firstName: string;
  let lastName: string;
  do {
    firstName = rng.pick(latam ? FIRST_NAMES_LATAM : FIRST_NAMES_INTL);
    lastName = rng.pick(latam ? LAST_NAMES_LATAM : LAST_NAMES_INTL);
  } while (taken.has(`${firstName} ${lastName}`));
  taken.add(`${firstName} ${lastName}`);
  const rate = plan.rate ?? rng.int(16, 30);
  return {
    firstName,
    lastName,
    email: emailFor(firstName, lastName, taken),
    timezone: rng.pick(latam ? TIMEZONES_LATAM : TIMEZONES_INTL),
    level: rng.pick(LEVELS),
    rate,
    previousRate:
      rate > 0 && plan.joinedWeeksAgo > RATE_RAISE_WEEKS_AGO ? rate - rng.int(1, 3) : undefined,
    lessonsPerWeek: rng.chance(0.3) ? 2 : 1,
    duration: rng.pick(DURATIONS),
    payer: rng.pick(PAYERS),
    reportShare: rng.pick([0, 0.3, 0.6, 0.9]),
    showcase: [],
    ...plan,
  };
}

/**
 * The two demo tutors: a busy English tutor with about 20 active students and every
 * situation the demo needs, and a Spanish tutor with a few students, whose data the
 * English tutor must never see.
 */
export function demoTutors(rng: Random, taken: Set<string>): TutorPlan[] {
  const en = rng.fork('english');
  const activeJoined = [
    56, 55, 54, 52, 50, 48, 46, 44, 40, 36, 32, 30, 26, 24, 20, 16, 14, 10, 6, 3,
  ];
  const english: StudentPlan[] = activeJoined.map((joinedWeeksAgo) =>
    student(en, 'English', taken, { joinedWeeksAgo }),
  );
  // Fixed roles, so the demo always has them.
  Object.assign(english[1], { showcase: ['adjustments'], payer: 'prepaid' });
  Object.assign(english[2], { showcase: ['voided-payment'], payer: 'monthly' });
  Object.assign(english[3], { showcase: ['pending-report'], payer: 'after-lessons' });
  Object.assign(english[4], { showcase: ['dismissed-report'], payer: 'after-lessons' });
  Object.assign(english[5], { payer: 'stopped-paying', reportShare: 0 });
  Object.assign(english[9], { payer: 'free', rate: 0, previousRate: undefined, lessonsPerWeek: 1 });
  Object.assign(english[19], { level: 'A1', duration: 60 });
  english[0].lessonsPerWeek = 2;
  english.push(
    student(en, 'English', taken, { joinedWeeksAgo: 50, archivedWeeksAgo: 20, payer: 'monthly' }),
    student(en, 'English', taken, { joinedWeeksAgo: 40, archivedWeeksAgo: 12 }),
    // Left owing money.
    student(en, 'English', taken, {
      joinedWeeksAgo: 30,
      archivedWeeksAgo: 6,
      payer: 'stopped-paying',
    }),
  );

  const es = rng.fork('spanish');
  const spanish: StudentPlan[] = [44, 30, 18, 9, 4].map((joinedWeeksAgo) =>
    student(es, 'Spanish', taken, { joinedWeeksAgo }),
  );
  spanish.push(student(es, 'Spanish', taken, { joinedWeeksAgo: 36, archivedWeeksAgo: 10 }));

  return [
    {
      key: 'english',
      fullName: 'Valeria Quiroga',
      email: 'english.tutor@example.com',
      language: 'English',
      timezone: 'America/Argentina/Buenos_Aires',
      cutoffHours: 24,
      defaultRate: 25,
      bio: 'English teacher (CELTA) with ten years of experience. Business English and exam preparation.',
      paymentInstructions:
        'PayPal: english.tutor@example.com · Wise or bank transfer: ask me for the details.',
      students: english,
      showcaseInvitations: true,
      randomCorrectionRate: 0,
    },
    {
      key: 'spanish',
      fullName: 'Diego Herrera',
      email: 'spanish.tutor@example.com',
      language: 'Spanish',
      timezone: 'America/Argentina/Buenos_Aires',
      cutoffHours: 12,
      defaultRate: 22,
      bio: 'Profesor de español rioplatense para extranjeros. Conversación y preparación DELE.',
      paymentInstructions: 'Wise (USD) or PayPal: spanish.tutor@example.com.',
      students: spanish,
      showcaseInvitations: false,
      randomCorrectionRate: 0.01,
    },
  ];
}

/** Background tutors for load measurements: same shape of data, generated in bulk. */
export function loadTutors(rng: Random, count: number, studentsPerTutor: number): TutorPlan[] {
  return Array.from({ length: count }, (_, t) => {
    const r = rng.fork(`load-${t}`);
    const language: TaughtLanguage = t % 2 === 0 ? 'English' : 'Spanish';
    const taken = new Set<string>();
    const students = Array.from({ length: studentsPerTutor }, (_, s) => {
      const plan = student(r, language, taken, { joinedWeeksAgo: r.int(2, 56) });
      plan.email = `student${t + 1}-${s + 1}@load.example.com`;
      if (s % 7 === 6) plan.archivedWeeksAgo = r.int(1, Math.max(1, plan.joinedWeeksAgo - 4));
      if (s === 0) plan.payer = 'stopped-paying';
      return plan;
    });
    return {
      key: `load-${t + 1}`,
      fullName: `Load Tutor ${t + 1}`,
      email: `tutor${t + 1}@load.example.com`,
      language,
      timezone: 'America/Argentina/Buenos_Aires',
      cutoffHours: 24,
      defaultRate: 25,
      bio: 'Generated for load testing.',
      paymentInstructions: 'PayPal.',
      students,
      showcaseInvitations: false,
      randomCorrectionRate: 0.01,
    };
  });
}
