import { Component, inject, signal } from "@angular/core";
import { AuthService } from "../../core/services/auth.service";
import { MOCK_STUDENT_ID } from "../lessons/lessons.service";
import { Student, StudentService } from "../students/students.service";
import { VocabInput, VocabWord, VocabularyService, nextMastery } from "./vocabulary.service";
import { LoadingComponent } from "../../shared/components/loading/loading.component";
import { VocabularyListComponent } from "./components/vocabularyList/vocabularyList.component";
import { FlashcardDeckComponent, Rated } from "./components/flashcardDeck/flashcardDeck.component";

type Tab = 'list' | 'practice';

@Component({
    selector: 'app-vocabulary',
    standalone: true,
    imports: [LoadingComponent, VocabularyListComponent, FlashcardDeckComponent],
    templateUrl: './vocabulary.component.html',
    styleUrl: './vocabulary.component.css',
})

export class VocabularyComponent {
    auth = inject(AuthService);
    private service = inject(VocabularyService);
    private studentsService = inject(StudentService);

    words = signal<VocabWord[]>([]);
    students = signal<Student[]>([]);
    loading = signal(true);
    saving = signal(false);
    tab = signal<Tab>('list');

    constructor() {
        const studentId = this.auth.isStudent() ? MOCK_STUDENT_ID : undefined;
        this.service.getAll(studentId).subscribe(list => {
        this.words.set(list);
        this.loading.set(false);
        });

        if (this.auth.isTutor()) {
        this.studentsService.getAll().subscribe(list => this.students.set(list));
        }
    }

    add(data: VocabInput): void {
        this.saving.set(true);
        this.service.create(data).subscribe({
        next: word => {
            this.words.update(list => [...list, word]);
            this.saving.set(false);
        },
        error: () => this.saving.set(false),
        });
    }

    remove(word: VocabWord): void {
        if (!confirm(`¿Eliminar "${word.term}"?`)) return;
        this.service.delete(word.id).subscribe(() => {
        this.words.update(list => list.filter(w => w.id !== word.id));
        });
    }

        rate(event: Rated): void {
        const word = this.words().find(w => w.id === event.id);
        if (!word) return;
        const mastery = nextMastery(word.mastery, event.knew);
        this.service.setMastery(word.id, mastery).subscribe(updated => {
        this.words.update(list => list.map(w => (w.id === updated.id ? updated : w)));
        });
    }
}