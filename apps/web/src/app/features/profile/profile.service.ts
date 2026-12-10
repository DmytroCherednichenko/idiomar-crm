import { Injectable, inject } from '@angular/core';
import { Observable, of, delay, forkJoin, map, throwError } from 'rxjs';
import { Role } from '../../core/services/auth.service';
import { LessonService, MOCK_STUDENT_ID } from '../lessons/lessons.service';
import { StudentService } from '../students/students.service';

export interface ProfileData {
  name: string;
  email: string;
  phone: string;
}

export interface SummaryItem {
  label: string;
  value: string | number;
}

const MOCK_PHONES: Record<number, string> = {
  1: '11 5555-0000',
  2: '11 5555-1111',
};
const MOCK_PASSWORDS: Record<number, string> = { 1: '1234', 2: '1234' };

@Injectable({ providedIn: 'root' })
export class ProfileService {
    private studentsService = inject(StudentService);
    private lessonsService = inject(LessonService);

    getPhone(userId: number): Observable<string> {
        return of(MOCK_PHONES[userId] ?? '').pipe(delay(300));
    }

    update(userId: number, data: ProfileData): Observable<ProfileData> {
        MOCK_PHONES[userId] = data.phone;
        return of(data).pipe(delay(400));
    }

    changePassword(userId: number, current: string, next: string): Observable<void> {
        if (MOCK_PASSWORDS[userId] !== current) {
        return throwError(() => new Error('La contraseña actual no es correcta'));
        }
        MOCK_PASSWORDS[userId] = next;
        return of(void 0).pipe(delay(400));
    }

    getSummary(role: Role): Observable<SummaryItem[]> {
        const studentId = role === 'student' ? MOCK_STUDENT_ID : undefined;
        return forkJoin({
            students: this.studentsService.getAll(),
            lessons: this.lessonsService.getAll(studentId),
        }).pipe(
            map(({ students, lessons }) => {
                const scheduled = lessons.filter(l => l.status === 'scheduled').length;
                const completed = lessons.filter(l => l.status === 'completed').length;

                if (role === 'tutor') {
                    return [
                        { label: 'Alumnos activos', value: students.filter(s => s.status === 'active').length },
                        { label: 'Clases programadas', value: scheduled },
                        { label: 'Clases completadas', value: completed },
                    ];
                }
                
                const me = students.find(s => s.id === MOCK_STUDENT_ID);
                return [
                    { label: 'Idioma', value: me?.language ?? '—' },
                    { label: 'Nivel', value: me?.level ?? '—' },
                    { label: 'Tutor', value: 'Laura Tutor' },
                    { label: 'Clases completadas', value: completed },
                ];
            })
        );
    }
}