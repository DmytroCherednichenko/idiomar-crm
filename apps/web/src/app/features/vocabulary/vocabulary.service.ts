import { Injectable } from '@angular/core';
import { Observable, of, delay, throwError } from 'rxjs';

export type Mastery = 'new' | 'learning' | 'mastered';

export interface VocabWord {
  id: number;
  studentId: number;
  studentName: string;
  term: string;
  translation: string;
  example: string;
  category: string;
  mastery: Mastery;
}

export type VocabInput = Omit<VocabWord, 'id' | 'mastery'>;

export const MASTERY_LABELS: Record<Mastery, string> = {
  new: 'Nueva',
  learning: 'Aprendiendo',
  mastered: 'Dominada',
};

export const CATEGORIES = ['General', 'Verbos', 'Phrasal verbs', 'Viajes', 'Trabajo', 'Comida'];

export function nextMastery(current: Mastery, knew: boolean): Mastery {
  if (!knew) return 'learning';
  return current === 'new' ? 'learning' : 'mastered';
}

let MOCK_WORDS: VocabWord[] = [
  {
    id: 1,
    studentId: 1,
    studentName: 'Juan Pérez',
    term: 'Although',
    translation: 'Aunque',
    example: 'Although it was raining, we went out.',
    category: 'General',
    mastery: 'learning',
  },
  {
    id: 2,
    studentId: 1,
    studentName: 'Juan Pérez',
    term: 'To give up',
    translation: 'Rendirse',
    example: 'Never give up on your goals.',
    category: 'Phrasal verbs',
    mastery: 'new',
  },
  {
    id: 3,
    studentId: 1,
    studentName: 'Juan Pérez',
    term: 'Schedule',
    translation: 'Horario / agenda',
    example: 'My schedule is full this week.',
    category: 'Trabajo',
    mastery: 'mastered',
  },
  {
    id: 4,
    studentId: 1,
    studentName: 'Juan Pérez',
    term: 'Luggage',
    translation: 'Equipaje',
    example: 'Where can I leave my luggage?',
    category: 'Viajes',
    mastery: 'new',
  },
  {
    id: 5,
    studentId: 1,
    studentName: 'Juan Pérez',
    term: 'To look forward to',
    translation: 'Esperar con ganas',
    example: 'I look forward to meeting you.',
    category: 'Phrasal verbs',
    mastery: 'learning',
  },
  {
    id: 6,
    studentId: 2,
    studentName: 'María Gómez',
    term: 'Recipe',
    translation: 'Receta',
    example: 'This recipe is very easy.',
    category: 'Comida',
    mastery: 'new',
  },
  {
    id: 7,
    studentId: 3,
    studentName: 'Carlos Díaz',
    term: 'Deadline',
    translation: 'Fecha límite',
    example: 'We must meet the deadline.',
    category: 'Trabajo',
    mastery: 'learning',
  },
];

@Injectable({ providedIn: 'root' })
export class VocabularyService {
  getAll(studentId?: number): Observable<VocabWord[]> {
    const list = MOCK_WORDS.filter((w) => !studentId || w.studentId === studentId).sort((a, b) =>
      a.term.localeCompare(b.term),
    );
    return of(list).pipe(delay(400));
  }

  create(data: VocabInput): Observable<VocabWord> {
    const nextId = Math.max(0, ...MOCK_WORDS.map((w) => w.id)) + 1;
    const word: VocabWord = { id: nextId, ...data, mastery: 'new' };
    MOCK_WORDS = [...MOCK_WORDS, word];
    return of(word).pipe(delay(300));
  }

  setMastery(id: number, mastery: Mastery): Observable<VocabWord> {
    const current = MOCK_WORDS.find((w) => w.id === id);
    if (!current) return throwError(() => new Error('Palabra no encontrada'));
    const updated: VocabWord = { ...current, mastery };
    MOCK_WORDS = MOCK_WORDS.map((w) => (w.id === id ? updated : w));
    return of(updated).pipe(delay(150));
  }

  delete(id: number): Observable<void> {
    MOCK_WORDS = MOCK_WORDS.filter((w) => w.id !== id);
    return of(void 0).pipe(delay(300));
  }
}
