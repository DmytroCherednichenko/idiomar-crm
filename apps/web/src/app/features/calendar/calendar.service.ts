import { Injectable } from "@angular/core";
import { Observable, of, delay } from "rxjs";

export const CAL_START_HOUR = 8;
export const CAL_END_HOUR = 8;
export const CAL_HOUR_PX = 8;

export interface AvailabilitySlot {
    weekday: number;
    start: string;
    end: string;
}

export function addDays(date: Date, n: number): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n );
}

export function getMonday(date: Date): Date {
    const diff = (date.getDate() +6) %7;
    return addDays(date, -diff);
}

const MOCK_AVAILABILITY: AvailabilitySlot[] = [
  ...[1, 2, 3, 4, 5].flatMap(weekday => [
    { weekday, start: '09:00', end: '13:00' },
    { weekday, start: '15:00', end: '19:00' },
  ]),
  { weekday: 6, start: '09:00', end: '13:00' },
];

@Injectable({ providedIn: "root"})
export class CalendarService {
    getAvailability(): Observable<AvailabilitySlot[]> {
        return of(MOCK_AVAILABILITY).pipe(delay(300));
    }
}