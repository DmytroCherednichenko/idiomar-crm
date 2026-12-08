import { Component, OnInit, inject, input, output } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { Student } from "../../../students/students.service";
import { DURATIONS, hasConflict, Lesson, LessonInput } from "../../../lessons/lessons.service";

@Component({
  selector: 'app-schedule-lesson',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './scheduleLesson.component.html',
  styleUrl: './scheduleLesson.component.css',
})

export class ScheduleLessonComponent implements OnInit{
    private fb =inject(FormBuilder);

    date = input.required<string>();
    time = input.required<string>();
    students = input<Student[]>([]);
    lessons = input<Lesson[]>([]);
    saving = input(false);

    save = output<LessonInput>();
    cancel = output<void>();

    durations = DURATIONS;

    form = this.fb.nonNullable.group({
        studentId: [0, Validators.min(1)],
        title: ['', Validators.required],
        date: ['', Validators.required],
        startTime: ['', Validators.required],
        duration: [60, Validators.required],
    });    

    ngOnInit(): boolean {
        const v = this.form.getRawValue();
        return !!v.date && !!v.startTime && hasConflict(this.lessons(), v.date, v.startTime, v.duration);
    }

    conflict(): boolean{
        const v = this.form.getRawValue();
        return !!v.date && !!v.startTime && hasConflict(this.lessons(), v.date, v.startTime, v.duration);
    }

    submit(): void {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }
        const v = this.form.getRawValue();
        const student = this.students().find(s => s.id === v.studentId);
        if (!student || this.conflict()) return;
        this.save.emit({ ...v, studentName: student.name, status: "scheduled", notes: ""});
    }
}