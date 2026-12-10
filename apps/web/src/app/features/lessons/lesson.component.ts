import { Component, computed, inject, signal } from "@angular/core";
import { AuthService } from "../../core/services/auth.service";
import { Lesson, LessonInput, LessonStatus, LessonService, MOCK_STUDENT_ID } from "./lessons.service";
import { Student, StudentService } from '../students/students.service';
import { LoadingComponent } from '../../shared/components/loading/loading.component';
import { EmptyStateComponent } from '../../shared/components/emptyState/emptyState.component';
import { LessonCardComponent } from './components/lessonCard/lessonCard.component';
import { LessonFormComponent } from './components/lessonForm/lessonForm.component';
import { LessonDetailComponent } from './components/lessonDetail/lessonDetail.component';

type View = 'list' | 'form' | 'detail';
type Filter = 'all' | LessonStatus;

@Component({
    selector: 'app-lessons',
    standalone: true,
    imports: [ LoadingComponent, EmptyStateComponent, LessonCardComponent, LessonFormComponent, LessonDetailComponent],
    templateUrl: './lesson.component.html',
    styleUrl: './lesson.component.css',
})

export class LessonComponent {
    auth = inject(AuthService);
    private service = inject(LessonService);
    private studentService = inject(StudentService);

    lessons = signal<Lesson[]>([]);
    students = signal<Student[]>([]);
    loading = signal(true);
    saving = signal(false);
    view = signal<View>('list');
    selected = signal<Lesson | null>(null);
    filter = signal<Filter>('all');

    visible = computed(() => {
        const f = this.filter();
        return f === "all" ? this.lessons() : this.lessons().filter(l => l.status === f);
    });

    constructor() {
        this.loading();
        if (this.auth.isTutor()) {
            this.studentService.getAll().subscribe(list => this.students.set(list));
        }
    }

    load(): void {
        this.loading.set(true);
        const studentId = this.auth.isStudent() ? MOCK_STUDENT_ID : undefined;
        this.service.getAll(studentId).subscribe(list => {
            this.lessons.set(list);
            this.loading.set(false);
        })
    }

    onFilter(event: Event): void {
        this.filter.set((event.target as HTMLSelectElement).value as Filter);
    }

    openNew(): void {
        this.selected.set(null);
        this.view.set("form");
    }

    openDetail(lesson: Lesson): void {
        this.selected.set(lesson);
        this.view.set("detail");
    }

    openEdit(lesson: Lesson): void {
        this.selected.set(lesson);
        this.view.set("form");
    }

    backToList(): void {
        this.selected.set(null);
        this.view.set("list");
    }

    save(data: LessonInput): void {
        const current = this.selected();
        this.saving.set(true);
        const request$ = current
            ? this.service.update(current.id, data)
            : this.service.create(data);
        
        request$.subscribe({
            next: () => {
                this.saving.set(false);
                this.backToList();
                this.load();
            },
            error: () => this.saving.set(false),
        });
    }

    changeStatus(lesson: Lesson, status: LessonStatus): void {
        this.service.setStatus(lesson.id, status).subscribe(update =>{
            this.selected.set(update);
            this.load();
        });
    }

    remove(lesson: Lesson): void {
        if (!confirm("Eliminar la clase ${lesson.title}?")) return;
        this.service.delete(lesson.id).subscribe(() =>{
            this.backToList();
            this.load();
        });
    }
}
