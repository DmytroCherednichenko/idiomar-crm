import { Component, computed, inject, signal } from "@angular/core";
import { AuthService } from "../../core/services/auth.service";
import { Homework, HomeworkInput, HomeworkReview, HomeworkService, HomeworkStatus } from "./homework.service";
import { Lesson, LessonService, MOCK_STUDENT_ID } from "../lessons/lessons.service";
import { Student, StudentService } from "../students/students.service";
import { LoadingComponent } from "../../shared/components/loading/loading.component";
import { HomeworkListComponent } from './components/homeworkList/homeworkList.component';
import { HomeworkFormComponent } from './components/homeworkForm/homeworkForm.component';
import { HomeworkReviewComponent } from './components/homeworkReview/homeworkReview.component';

type View = 'list' | 'form' | 'detail';
type Filter = 'all' | HomeworkStatus;

@Component({
  selector: 'app-homework',
  standalone: true,
  imports: [LoadingComponent, HomeworkListComponent, HomeworkFormComponent, HomeworkReviewComponent],
  templateUrl: './homework.component.html',
  styleUrl: './homework.component.css',
})

export class HomeworkComponent {
    auth = inject(AuthService);
    private service = inject(HomeworkService);
    private studentsService = inject(StudentService);
    private lessonsService = inject(LessonService);

    items = signal<Homework[]>([]);
    students = signal<Student[]>([]);
    lessons = signal<Lesson[]>([]);

    loading = signal(true);
    saving = signal(false);
    view = signal<View>('list');
    selected = signal<Homework | null>(null);
    filter = signal<Filter>('all'); 

    visible = computed(() => {
        const f = this.filter();
        return f === "all" ? this.items() : this.items().filter(h => h.status === f);
    });

    selectedLessonTitle = computed(() =>{
        const id = this.selected()?.lessonId;
        return this.lessons().find(l => l.id === id)?.title ?? null;
    })

    constructor() {
        this.load();
        if (this.auth.isTutor()) {
            this.studentsService.getAll().subscribe(list => this.students.set(list));
            this.lessonsService.getAll().subscribe(list => this.lessons.set(list));
        } else {
            this.lessonsService.getAll(MOCK_STUDENT_ID).subscribe(list => this.lessons.set(list));
        }
    }

    load(): void {
        this.loading.set(true);
        const studentId = this.auth.isStudent() ? MOCK_STUDENT_ID : undefined;
        this.service.getAll(studentId).subscribe(list => {
            this.items.set(list);
            this.loading.set(false);
        });
    }

    onFilter(event: Event): void {
        this.filter.set((event.target as HTMLSelectElement).value as Filter);
    }

    openNew(): void {
        this.selected.set(null);
        this.view.set("form");
    }

    openDetail(hw: Homework): void {
        this.selected.set(hw);
        this.view.set("detail");
    }

    openEdit(hw: Homework): void {
        this.selected.set(hw)
        this.view.set("form");
    }

    backToList(): void {
        this.selected.set(null);
        this.view.set("list");
    }

    save(data: HomeworkInput): void {
        const current = this.selected();
        this.saving.set(true);
        const request$ = current
        ? this.service.update(current.id, data)
        : this.service.create(data);

        request$.subscribe({
            next: () =>{
                this.saving.set(false);
                this.backToList();
                this.load();
            },
            error: () => this.saving.set(false),
        });
    }

    submitAnswer (hw: Homework, answer: string): void {
        this.saving.set(true);
        this.service.submit(hw.id, answer).subscribe({
            next: updated => {
                this.saving.set(false);
                this.selected.set(updated);
                this.load();
            },
            error: () => this.saving.set(false),
        });
    }

    review(hw: Homework, review: HomeworkReview): void {
        this.saving.set(true);
        this.service.review(hw.id, review).subscribe({
            next: updated => {
                this.saving.set(false);
                this.selected.set(updated);
                this.load();
            },
            error: () => this.saving.set(false),
        });
    }

    remove(hw: Homework): void {
        if (!confirm(`¿Eliminar la tarea "${hw.title}"?`)) return;
        this.service.delete(hw.id).subscribe(() => {
            this.backToList();
            this.load();
        });
    }
}