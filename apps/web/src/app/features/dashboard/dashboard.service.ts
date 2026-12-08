import { Injectable } from "@angular/core";
import { Observable, of, delay } from "rxjs";
import { Role } from "../../core/services/auth.service";

export interface StatCard {
    label: string;
    value: string | number;
    icon: string;
}

export interface UpcomingLesson {
    id: number;
    title: string;
    person: string;
    date: Date;
}

export interface DashboardData {
    stats: StatCard[];
    upcoming: UpcomingLesson[]
}

function inHours(h: number): Date{
    return new Date(Date.now() + h*60*60*1000);
}

const TUTOR_DATA: DashboardData = {
  stats: [
    { label: 'Alumnos activos', value: 12, icon: '👥' },
    { label: 'Clases de hoy', value: 4, icon: '📅' },
    { label: 'Tareas por revisar', value: 7, icon: '📝' },
    { label: 'Pagos pendientes', value: 3, icon: '💰' },
  ],
  upcoming: [
    { id: 1, title: 'Inglés - Conversación', person: 'Juan Pérez', date: inHours(2) },
    { id: 2, title: 'Inglés - Gramática', person: 'María Gómez', date: inHours(5) },
    { id: 3, title: 'Inglés - Business', person: 'Carlos Díaz', date: inHours(26) },
  ],
};

const STUDENT_DATA: DashboardData = {
  stats: [
    { label: 'Próxima clase', value: 'Hoy 18:00', icon: '📅' },
    { label: 'Tareas pendientes', value: 2, icon: '📝' },
    { label: 'Palabras aprendidas', value: 148, icon: '📚' },
    { label: 'Saldo', value: '$ 0', icon: '💰' },
  ],
  upcoming: [
    { id: 1, title: 'Inglés - Conversación', person: 'Laura Tutor', date: inHours(3) },
    { id: 2, title: 'Inglés - Gramática', person: 'Laura Tutor', date: inHours(50) },
  ],
};

@Injectable({ providedIn: "root"})
export class DashboardService {
    getData(role: Role): Observable<DashboardData>{
        return of(role === "tutor" ? TUTOR_DATA : STUDENT_DATA).pipe(delay(400));
    }
}