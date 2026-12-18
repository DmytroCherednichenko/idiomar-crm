import { Injectable } from '@angular/core';
import { Observable, of, delay, throwError } from 'rxjs';

export type LessonStatus = 'scheduled' | 'completed' | 'cancelled';

export interface Lesson {
  id: number;
  studentId: number;
  studentName: string;
  title: string;
  date: string;
  startTime: string;
  duration: number;
  status: LessonStatus;
  notes: string;
}

export type LessonInput = Omit<Lesson, 'id'>;

export const DURATIONS = [30, 45, 60, 90, 120];

export const STATUS_LABELS: Record<LessonStatus, string> = {
  scheduled: 'Programada',
  completed: 'Completada',
  cancelled: 'Cancelada',
};

export const MOCK_STUDENT_ID = 1;

export function toISODate(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(min: number): string {
  const h = String(Math.floor(min / 60)).padStart(2, '0');
  const m = String(min % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function hasConflict(
  lessons: Lesson[],
  date: string,
  start: string,
  duration: number,
  excludeId?: number,
): boolean {
  const s = timeToMinutes(start);
  const e = s + duration;
  return lessons.some((l) => {
    if (l.id === excludeId || l.status === 'cancelled' || l.date !== date) return false;
    const ls = timeToMinutes(l.startTime);
    return s < ls + l.duration && ls < e;
  });
}

function dayoffset(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

let MOCK_LESSONS: Lesson[] = [
  {
    id: 1,
    studentId: 1,
    studentName: 'Juan Pérez',
    title: 'Conversación',
    date: dayoffset(0),
    startTime: '10:00',
    duration: 60,
    status: 'scheduled',
    notes: '',
  },
  {
    id: 2,
    studentId: 2,
    studentName: 'María Gómez',
    title: 'Gramática',
    date: dayoffset(0),
    startTime: '16:00',
    duration: 60,
    status: 'scheduled',
    notes: 'Repasar present perfect.',
  },
  {
    id: 3,
    studentId: 3,
    studentName: 'Carlos Díaz',
    title: 'Business English',
    date: dayoffset(1),
    startTime: '09:30',
    duration: 90,
    status: 'scheduled',
    notes: '',
  },
  {
    id: 4,
    studentId: 1,
    studentName: 'Juan Pérez',
    title: 'Preparación First',
    date: dayoffset(2),
    startTime: '17:00',
    duration: 60,
    status: 'scheduled',
    notes: '',
  },
  {
    id: 5,
    studentId: 2,
    studentName: 'María Gómez',
    title: 'Vocabulario',
    date: dayoffset(-2),
    startTime: '11:00',
    duration: 45,
    status: 'completed',
    notes: 'Muy buen avance.',
  },
  {
    id: 6,
    studentId: 1,
    studentName: 'Juan Pérez',
    title: 'Conversación',
    date: dayoffset(-4),
    startTime: '10:00',
    duration: 60,
    status: 'cancelled',
    notes: 'Avisó que no podía.',
  },
];

@Injectable({ providedIn: 'root' })
export class LessonService {
  getAll(studentId?: number): Observable<Lesson[]> {
    const list = MOCK_LESSONS.filter((l) => !studentId || l.studentId === studentId).sort((a, b) =>
      (a.date + a.startTime).localeCompare(b.date + b.startTime),
    );
    return of(list).pipe(delay(400));
  }

  create(data: LessonInput): Observable<Lesson> {
    const nextId = Math.max(0, ...MOCK_LESSONS.map((l) => l.id)) + 1;
    const lesson: Lesson = { id: nextId, ...data };
    MOCK_LESSONS = [...MOCK_LESSONS, lesson];
    return of(lesson).pipe(delay(300));
  }

  update(id: number, data: LessonInput): Observable<Lesson> {
    if (!MOCK_LESSONS.some((l) => l.id === id)) {
      return throwError(() => new Error('Clase no encontrada'));
    }
    const updated: Lesson = { id, ...data };
    MOCK_LESSONS = MOCK_LESSONS.map((l) => (l.id === id ? updated : l));
    return of(updated).pipe(delay(300));
  }

  setStatus(id: number, status: LessonStatus): Observable<Lesson> {
    const current = MOCK_LESSONS.find((l) => l.id === id);
    if (!current) return throwError(() => new Error('Clase no encontrada'));
    return this.update(id, {
      studentId: current.studentId,
      studentName: current.studentName,
      title: current.title,
      date: current.date,
      startTime: current.startTime,
      duration: current.duration,
      status,
      notes: current.notes,
    });
  }

  delete(id: number): Observable<void> {
    MOCK_LESSONS = MOCK_LESSONS.filter((l) => l.id !== id);
    return of(void 0).pipe(delay(300));
  }
}
