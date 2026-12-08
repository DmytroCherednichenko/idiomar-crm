import { Component, OnInit, inject, input, output } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { LANGUAGES, LEVELS, Level, Student, StudentInput } from "../../students.service";

@Component({
    selector: 'app-student-form',
    standalone: true,
    imports: [ReactiveFormsModule],
    templateUrl: './student-form.component.html',
    styleUrl: './student-form.component.css',
})

export class StudentFormComponent implements OnInit{
    private fb = inject(FormBuilder);

    student = input<Student | null>(null);
    saving = input(false);

    save = output<StudentInput>();
    cancel = output<void>();

    levels = LEVELS;
    languages = LANGUAGES;

    form = this.fb.nonNullable.group({
        name: ['', Validators.required],
        email: ['', [Validators.required, Validators.email]],
        phone: [''],
        language: ['Inglés', Validators.required],
        level: ['A1' as Level, Validators.required],
        status: ['active' as 'active' | 'inactive', Validators.required],
        notes: [''],
    });

    ngOnInit(): void {
        const s = this.student();
        if(s) {
            const { id, ...data } = s;
            this.form.patchValue(data);
        }
    }

    submit(): void {
        if (this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }
        this.save.emit(this.form.getRawValue());
    }
}