import { Component, OnInit, inject, input, output } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { Homework, HomeworkInput } from "../../homework.service";
import { Lesson, toISODate } from "../../../lessons/lessons.service";
import { Student } from "../../../students/students.service";

@Component({
  selector: 'app-homework-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './homeworkForm.component.html',
  styleUrl: './homeworkForm.component.css',
})

export class HomeworkFormComponent implements OnInit {
    private fb = inject(FormBuilder);

    homework = input<Homework | null>(null);
    students = input<Student[]>([]);
    lessons = input<Lesson[]>([]);
    saving = input(false);

    save = output<HomeworkInput>();
    cancel = output<void>();

    form = this.fb.nonNullable.group({
        studentId: [0, Validators.min(1)],
        lessonId: [null as number | null],
        title: ['', Validators.required],
        description: ['', Validators.required],
        dueDate: [toISODate(new Date()), Validators.required],
    });

    ngOnInit(): void {
        const h = this.homework();
        if(h) {
            this.form.patchValue({
                studentId: h.studentId,
                lessonId: h.lessonId,
                title: h.title,
                description: h.description,
                dueDate: h.dueDate,
            });
        }
    }

    studentLessons(): Lesson[] {
        const id = this.form.controls.studentId.value;
        return this.lessons().filter(l => l.studentId === id);
    }

    onStudentChange(): void {
        this.form.controls.lessonId.setValue(null);
    }

    submit(): void {
        if(this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }
        const v = this.form.getRawValue();
        const student = this.students().find(s => s.id === v.studentId);
        if(!student) return;
        this.save.emit({ ...v, studentName: student.name });
    }
}   