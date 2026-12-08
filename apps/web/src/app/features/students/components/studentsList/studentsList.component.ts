import { Component, computed, input, output, signal } from "@angular/core";
import { Student } from "../../students.service";
import { AvatarComponent } from "../../../../shared/components/avatar/avatar.component";
import { EmptyStateComponent } from "../../../../shared/components/emptyState/emptyState.component";

@Component({
    selector: 'app-students-list',
    standalone: true,
    imports: [AvatarComponent, EmptyStateComponent],
    templateUrl: './students-list.component.html',
    styleUrl: './students-list.component.css',
})

export class StudentsListComponent {
    students = input.required<Student[]>();

    create = output<void>();
    select = output<Student>();
    edit = output<Student>();

    search = signal("");

    filtered = computed(() => {
        const term = this.search().trim().toLowerCase();
        if (!term) return this.students();
        return this.students().filter(
            s =>
                s.name.toLowerCase().includes(term) ||
                s.email.toLowerCase().includes(term) ||
                s.language.toLowerCase().includes(term)
        );
    });

    onSearch(event: Event): void {
        this.search.set((event.target as HTMLInputElement).value);
    }

}