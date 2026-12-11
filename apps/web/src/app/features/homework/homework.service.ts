import { Injectable } from '@angular/core';
import { Observable, of, delay, throwError } from 'rxjs';
import { toISODate } from '../lessons/lessons.service';

export type HomeworkStatus = 'pending' | 'submitted' | 'reviewed';

export interface Homework {
  id: number;
  studentId: number;
  studentName: string;
  lessonId: number | null;
  title: string;
  description: string;
  dueDate: string;
  status: HomeworkStatus;
  answer: string;
  feedback: string;
  grade: number | null;
}

export type HomeworkInput = Pick<
  Homework,
  'studentId' | 'studentName' | 'lessonId' | 'title' | 'description' | 'dueDate'
>;

export interface HomeworkReview {
  feedback: string;
  grade: number | null;
}

export const HW_STATUS_LABELS: Record<HomeworkStatus, string> = {
  pending: 'Pendiente',
  submitted: 'Entregada',
  reviewed: 'Revisada',
};

export function isOverdue(h: Homework): boolean {
  return h.status === 'pending' && h.dueDate < toISODate(new Date());
}

function dayOffset(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

let MOCK_HOMEWORK: Homework[] = [
  {
    id: 1,
    studentId: 1,
    studentName: 'Juan Pérez',
    lessonId: 1,
    title: 'Past simple',
    description: 'Escribí 10 oraciones usando verbos irregulares en pasado.',
    dueDate: dayOffset(2),
    status: 'pending',
    answer: '',
    feedback: '',
    grade: null,
  },
  {
    id: 2,
    studentId: 1,
    studentName: 'Juan Pérez',
    lessonId: null,
    title: 'Ensayo: mi fin de semana',
    description: 'Un párrafo de 100 palabras sobre tu último fin de semana.',
    dueDate: dayOffset(-1),
    status: 'pending',
    answer: '',
    feedback: '',
    grade: null,
  },
  {
    id: 3,
    studentId: 2,
    studentName: 'María Gómez',
    lessonId: 2,
    title: 'Present perfect',
    description: 'Completá los ejercicios 3 y 4 de la guía.',
    dueDate: dayOffset(1),
    status: 'submitted',
    answer: 'I have lived here for five years. She has never travelled abroad...',
    feedback: '',
    grade: null,
  },
  {
    id: 4,
    studentId: 3,
    studentName: 'Carlos Díaz',
    lessonId: 3,
    title: 'Email profesional',
    description: 'Redactá un mail pidiendo una reunión.',
    dueDate: dayOffset(-5),
    status: 'reviewed',
    answer: 'Dear Mr. Smith, I would like to schedule a meeting...',
    feedback: 'Muy buen tono. Ojo con "would like to" vs "want to".',
    grade: 8,
  },
];

@Injectable({ providedIn: 'root' })
export class HomeworkService {
  getAll(studentId?: number): Observable<Homework[]> {
    const list = MOCK_HOMEWORK.filter((h) => !studentId || h.studentId === studentId).sort((a, b) =>
      a.dueDate.localeCompare(b.dueDate),
    );
    return of(list).pipe(delay(400));
  }

  create(data: HomeworkInput): Observable<Homework> {
    const nextId = Math.max(0, ...MOCK_HOMEWORK.map((h) => h.id)) + 1;
    const hw: Homework = {
      id: nextId,
      ...data,
      status: 'pending',
      answer: '',
      feedback: '',
      grade: null,
    };
    MOCK_HOMEWORK = [...MOCK_HOMEWORK, hw];
    return of(hw).pipe(delay(300));
  }

  update(id: number, data: HomeworkInput): Observable<Homework> {
    const current = MOCK_HOMEWORK.find((h) => h.id === id);
    if (!current) return throwError(() => new Error('Tarea no encontrada'));
    const updated: Homework = { ...current, ...data };
    MOCK_HOMEWORK = MOCK_HOMEWORK.map((h) => (h.id === id ? updated : h));
    return of(updated).pipe(delay(300));
  }

  submit(id: number, answer: string): Observable<Homework> {
    const current = MOCK_HOMEWORK.find((h) => h.id === id);
    if (!current) return throwError(() => new Error('Tarea no encontrada'));
    const updated: Homework = { ...current, answer, status: 'submitted' };
    MOCK_HOMEWORK = MOCK_HOMEWORK.map((h) => (h.id === id ? updated : h));
    return of(updated).pipe(delay(300));
  }

  review(id: number, review: HomeworkReview): Observable<Homework> {
    const current = MOCK_HOMEWORK.find((h) => h.id === id);
    if (!current) return throwError(() => new Error('Tarea no encontrada'));
    const updated: Homework = { ...current, ...review, status: 'reviewed' };
    MOCK_HOMEWORK = MOCK_HOMEWORK.map((h) => (h.id === id ? updated : h));
    return of(updated).pipe(delay(300));
  }

  delete(id: number): Observable<void> {
    MOCK_HOMEWORK = MOCK_HOMEWORK.filter((h) => h.id !== id);
    return of(void 0).pipe(delay(300));
  }
}
