import { Component, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import { MOCK_STUDENT_ID } from '../lessons/lessons.service';
import { Student, StudentService } from '../students/students.service';
import { BillingService, Payment, PaymentInput, PaymentStatus } from './billings.service';
import { LoadingComponent } from '../../shared/components/loading/loading.component';
import { BillingBalanceComponent } from './components/billingBalance/billingBalance.component';
import { PaymentFormComponent } from './components/paymentForm/paymentForm.component';
import { PaymentHistoryComponent } from './components/paymentHistory/paymentHistory.component';

type Filter = 'all' | PaymentStatus;

@Component({
  selector: 'app-billing',
  standalone: true,
  imports: [LoadingComponent, BillingBalanceComponent, PaymentFormComponent, PaymentHistoryComponent],
  templateUrl: './billings.component.html',
  styleUrl: './billings.component.css',
})
export class BillingComponent {
    auth = inject(AuthService);
    private service = inject(BillingService);
    private studentsService = inject(StudentService);

    payments = signal<Payment[]>([]);
    students = signal<Student[]>([]);
    loading = signal(true);
    saving = signal(false);
    showForm = signal(false);
    filter = signal<Filter>('all');

    visible = computed(() => {
        const f = this.filter();
        return f === 'all' ? this.payments() : this.payments().filter(p => p.status === f);
    });

    constructor() {
        this.load();
        if (this.auth.isTutor()) {
        this.studentsService.getAll().subscribe(list => this.students.set(list));
        }
    }

    load(): void {
        const studentId = this.auth.isStudent() ? MOCK_STUDENT_ID : undefined;
        this.service.getAll(studentId).subscribe(list => {
        this.payments.set(list);
        this.loading.set(false);
        });
    }

    onFilter(event: Event): void {
        this.filter.set((event.target as HTMLSelectElement).value as Filter);
    }

    create(data: PaymentInput): void {
        this.saving.set(true);
        this.service.create(data).subscribe({
        next: () => {
            this.saving.set(false);
            this.showForm.set(false);
            this.load();
        },
        error: () => this.saving.set(false),
        });
    }

    markAsPaid(payment: Payment): void {
        this.service.markAsPaid(payment.id).subscribe(() => this.load());
    }

    remove(payment: Payment): void {
        if (!confirm(`¿Eliminar el pago "${payment.concept}" de ${payment.studentName}?`)) return;
        this.service.delete(payment.id).subscribe(() => this.load());
    }
}