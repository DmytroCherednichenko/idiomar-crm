import { Component, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { METHOD_LABELS, PaymentInput, PaymentMethod } from '../../billings.service';
import { toISODate } from '../../../lessons/lessons.service';
import { Student } from '../../../students/students.service';

@Component({
  selector: 'app-payment-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './paymentForm.component.html',
  styleUrl: './paymentForm.component.css',
})
export class PaymentFormComponent {
    private fb = inject(FormBuilder);

    students = input<Student[]>([]);
    saving = input(false);

    save = output<PaymentInput>();
    cancel = output<void>();

    methods = Object.entries(METHOD_LABELS) as [PaymentMethod, string][];

    form = this.fb.nonNullable.group({
        studentId: [0, Validators.min(1)],
        concept: ['', Validators.required],
        amount: [0, [Validators.required, Validators.min(1)]],
        date: [toISODate(new Date()), Validators.required],
        method: ['transfer' as PaymentMethod, Validators.required],
    });

    submit(): void {
        if (this.form.invalid) {
        this.form.markAllAsTouched();
        return;
        }
        const v = this.form.getRawValue();
        const student = this.students().find(s => s.id === v.studentId);
        if (!student) return;
        this.save.emit({ ...v, studentName: student.name });
    }
}