import { Component, computed, inject, input, output, signal } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { Student } from "../../../students/students.service";
import { CATEGORIES, MASTERY_LABELS, Mastery, VocabInput, VocabWord } from "../../vocabulary.service";
import { EmptyStateComponent } from "../../../../shared/components/emptyState/emptyState.component";

type MasteryFilter = 'all' | Mastery;

@Component({
  selector: 'app-vocabulary-list',
  standalone: true,
  imports: [ReactiveFormsModule, EmptyStateComponent],
  templateUrl: './vocabularyList.component.html',
  styleUrl: './vocabularyList.component.css',
})

export class VocabularyListComponent {
    private fb = inject(FormBuilder);

    words = input<VocabWord[]>([]);
    students = input<Student[]>([]);
    canManage = input(false);
    saving = input(false);

    add = output<VocabInput>();
    remove = output<VocabWord>();

    labels = MASTERY_LABELS;
    categories = CATEGORIES;

    search = signal('');
    masteryFilter = signal<MasteryFilter>('all');
    showForm = signal(false);

    filtered = computed(() => {
        const term = this.search().trim().toLowerCase();
        const m = this.masteryFilter();
        return this.words().filter(
        w =>
            (m === 'all' || w.mastery === m) &&
            (!term ||
            w.term.toLowerCase().includes(term) ||
            w.translation.toLowerCase().includes(term) ||
            w.category.toLowerCase().includes(term))
        );
    });

    form = this.fb.nonNullable.group({
        studentId: [0, Validators.min(1)],
        term: ['', Validators.required],
        translation: ['', Validators.required],
        example: [''],
        category: ['General', Validators.required],
    });

    onSearch(event: Event): void {
        this.search.set((event.target as HTMLInputElement).value);
    }

    onMasteryFilter(event: Event): void {
        this.masteryFilter.set((event.target as HTMLSelectElement). value as MasteryFilter);
    }

    submit(): void {
        if(this.form.invalid) {
            this.form.markAllAsTouched();
            return;
        }
        const v = this.form.getRawValue();
        const student = this.students().find(s => s.id === v.studentId);
        if(!student) return;

        this.add.emit({ ...v, studentName: student.name});
        this.form.patchValue({ term: "", translation: "", example: ""});
        this.form.controls.term.markAsUntouched();
        this.form.controls.translation.markAsUntouched();
    }
}