import { Component, OnInit, inject, input, output } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  DURATIONS,
  Lesson,
  LessonInput,
  LessonStatus,
  STATUS_LABELS,
  hasConflict,
  toISODate,
} from '../../lessons.service';
import { Student } from '../../../students/students.service';

@Component({
  selector: 'app-lesson-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './lessonForm.component.html',
  styleUrl: './lessonForm.component.css',
})
export class LessonFormComponent implements OnInit {
  private fb = inject(FormBuilder);

  lesson = input<Lesson | null>(null);
  students = input<Student[]>([]);
  lessons = input<Lesson[]>([]);
  saving = input(false);

  save = output<LessonInput>();
  cancelRequested = output<void>();

  durations = DURATIONS;
  statuses = Object.entries(STATUS_LABELS) as [LessonStatus, string][];

  form = this.fb.nonNullable.group({
    studentId: [0, Validators.min(1)],
    title: ['', Validators.required],
    date: [toISODate(new Date()), Validators.required],
    startTime: ['10:00', Validators.required],
    duration: [60, Validators.required],
    status: ['scheduled' as LessonStatus, Validators.required],
    notes: [''],
  });

  ngOnInit(): void {
    const l = this.lesson();
    if (l) {
      this.form.patchValue({
        studentId: l.studentId,
        title: l.title,
        date: l.date,
        startTime: l.startTime,
        duration: l.duration,
        status: l.status,
        notes: l.notes,
      });
    }
  }

  conflict(): boolean {
    const v = this.form.getRawValue();
    return (
      v.status !== 'cancelled' &&
      !!v.date &&
      !!v.startTime &&
      hasConflict(this.lessons(), v.date, v.startTime, v.duration, this.lesson()?.id)
    );
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const student = this.students().find((s) => s.id === v.studentId);
    if (!student || this.conflict()) return;
    this.save.emit({ ...v, studentName: student.name });
  }
}
