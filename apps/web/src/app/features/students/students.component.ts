import { Component, inject, signal } from "@angular/core";
import { Student, StudentInput, StudentService } from "./students.service";
import { LoadingComponent } from "../../shared/components/loading/loading.component";
import { StudentsListComponent } from "./components/studentsList/studentsList.component";
import { StudentFormComponent } from "./components/studentForm/studentForm.component";
import { StudentDetailComponent } from "./components/studentDetail/studentDatail.component";

type View = 'list' | 'form' | 'detail';

@Component({
    selector: 'app-students',
    standalone: true,
    imports: [LoadingComponent, StudentsListComponent, StudentFormComponent, StudentDetailComponent],
    templateUrl: './students.component.html',
    styleUrl: './students.component.css',
})

export class StudentsComponent {
    private service = inject(StudentService);

    students = signal<Student[]>([]);
    loading = signal(true);
    saving = signal(false);
    view = signal<View>('list');
    selected = signal<Student | null>(null);

    constructor() {
        this.loading();
    }

    load(): void {
        this.loading.set(true);
        this.service.getAll().subscribe(list => {
            this.students.set(list);
            this.loading.set(false);
        })
    }

    openNew(): void {
        this.selected.set(null);
        this.view.set("form");
    }

    openDetail(student: Student): void {
        this.selected.set(student);
        this.view.set("detail");
    }

    openEdit(student: Student): void {
        this.selected.set(student);
        this.view.set("form");
    }

    backToList(): void {
        this.selected.set(null);
        this.view.set("list");
    }

    save(data: StudentInput): void {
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

    remove(student: Student): void {
        if(!confirm("Eliminar a ${student.name}?")) return;
        this.service.delete(student.id).subscribe(() => {
            this.backToList();
            this.load();
        })
    }
}