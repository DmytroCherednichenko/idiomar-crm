import { Injectable } from '@angular/core';
import { Observable, of, delay, throwError } from 'rxjs';

export type Level = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type StudentStatus = 'active' | 'inactive';

export interface Student {
  id: number;
  name: string;
  email: string;
  phone: string;
  language: string;
  level: Level;
  status: StudentStatus;
  notes: string;
}

export type StudentInput = Omit<Student, 'id'>;

export const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
export const LANGUAGES = ['Inglés', 'Portugués', 'Francés', 'Italiano', 'Alemán'];

let MOCK_STUDENTS: Student[] = [
  {
    id: 1,
    name: 'Juan Pérez',
    email: 'juan@mail.com',
    phone: '11 5555-1111',
    language: 'Inglés',
    level: 'B1',
    status: 'active',
    notes: 'Prepara examen First.',
  },
  {
    id: 2,
    name: 'María Gómez',
    email: 'maria@mail.com',
    phone: '11 5555-2222',
    language: 'Inglés',
    level: 'A2',
    status: 'active',
    notes: '',
  },
  {
    id: 3,
    name: 'Carlos Díaz',
    email: 'carlos@mail.com',
    phone: '11 5555-3333',
    language: 'Inglés',
    level: 'C1',
    status: 'active',
    notes: 'Inglés de negocios.',
  },
  {
    id: 4,
    name: 'Ana López',
    email: 'ana@mail.com',
    phone: '11 5555-4444',
    language: 'Portugués',
    level: 'A1',
    status: 'inactive',
    notes: 'Pausó por viaje.',
  },
];

@Injectable({ providedIn: 'root' })
export class StudentService {
  getAll(): Observable<Student[]> {
    return of([...MOCK_STUDENTS]).pipe(delay(400));
  }

  create(data: StudentInput): Observable<Student> {
    const nextId = Math.max(0, ...MOCK_STUDENTS.map((s) => s.id)) + 1;
    const student: Student = { id: nextId, ...data };
    MOCK_STUDENTS = [...MOCK_STUDENTS, student];
    return of(student).pipe(delay(300));
  }

  update(id: number, data: StudentInput): Observable<Student> {
    const exists = MOCK_STUDENTS.some((s) => s.id === id);
    if (!exists) return throwError(() => new Error('Alumno no encontrado'));
    const updated: Student = { id, ...data };
    MOCK_STUDENTS = MOCK_STUDENTS.map((s) => (s.id === id ? updated : s));
    return of(updated).pipe(delay(300));
  }

  delete(id: number): Observable<void> {
    MOCK_STUDENTS = MOCK_STUDENTS.filter((s) => s.id !== id);
    return of(void 0).pipe(delay(300));
  }
}
