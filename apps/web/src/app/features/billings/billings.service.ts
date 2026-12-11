import { Injectable } from '@angular/core';
import { Observable, of, delay, throwError } from 'rxjs';
import { toISODate } from '../lessons/lessons.service';

export type PaymentStatus = 'pending' | 'paid';
export type PaymentMethod = 'cash' | 'transfer' | 'card';

export interface Payment {
  id: number;
  studentId: number;
  studentName: string;
  concept: string;
  amount: number;
  date: string;
  method: PaymentMethod;
  status: PaymentStatus;
  paidDate: string | null;
}

export type PaymentInput = Omit<Payment, 'id' | 'status' | 'paidDate'>;

export const STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: 'Pendiente',
  paid: 'Pagado',
};

export const METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Efectivo',
  transfer: 'Transferencia',
  card: 'Tarjeta',
};

function dayOffset(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

let MOCK_PAYMENTS: Payment[] = [
  {
    id: 1,
    studentId: 1,
    studentName: 'Juan Pérez',
    concept: 'Cuota diciembre',
    amount: 45000,
    date: dayOffset(-3),
    method: 'transfer',
    status: 'pending',
    paidDate: null,
  },
  {
    id: 2,
    studentId: 1,
    studentName: 'Juan Pérez',
    concept: 'Cuota noviembre',
    amount: 45000,
    date: dayOffset(-33),
    method: 'transfer',
    status: 'paid',
    paidDate: dayOffset(-30),
  },
  {
    id: 3,
    studentId: 2,
    studentName: 'María Gómez',
    concept: 'Cuota diciembre',
    amount: 38000,
    date: dayOffset(-3),
    method: 'cash',
    status: 'pending',
    paidDate: null,
  },
  {
    id: 4,
    studentId: 3,
    studentName: 'Carlos Díaz',
    concept: 'Pack 8 clases Business',
    amount: 90000,
    date: dayOffset(-10),
    method: 'card',
    status: 'paid',
    paidDate: dayOffset(-10),
  },
  {
    id: 5,
    studentId: 3,
    studentName: 'Carlos Díaz',
    concept: 'Cuota diciembre',
    amount: 45000,
    date: dayOffset(-2),
    method: 'transfer',
    status: 'pending',
    paidDate: null,
  },
];

@Injectable({ providedIn: 'root' })
export class BillingService {
  getAll(studentId?: number): Observable<Payment[]> {
    const list = MOCK_PAYMENTS.filter((p) => !studentId || p.studentId === studentId).sort((a, b) =>
      b.date.localeCompare(a.date),
    );
    return of(list).pipe(delay(400));
  }

  create(data: PaymentInput): Observable<Payment> {
    const nextId = Math.max(0, ...MOCK_PAYMENTS.map((p) => p.id)) + 1;
    const payment: Payment = { id: nextId, ...data, status: 'pending', paidDate: null };
    MOCK_PAYMENTS = [...MOCK_PAYMENTS, payment];
    return of(payment).pipe(delay(300));
  }

  markAsPaid(id: number): Observable<Payment> {
    const current = MOCK_PAYMENTS.find((p) => p.id === id);
    if (!current) return throwError(() => new Error('Pago no encontrado'));
    const updated: Payment = { ...current, status: 'paid', paidDate: toISODate(new Date()) };
    MOCK_PAYMENTS = MOCK_PAYMENTS.map((p) => (p.id === id ? updated : p));
    return of(updated).pipe(delay(300));
  }

  delete(id: number): Observable<void> {
    MOCK_PAYMENTS = MOCK_PAYMENTS.filter((p) => p.id !== id);
    return of(void 0).pipe(delay(300));
  }
}
