import { Component, computed, inject, signal } from "@angular/core";
import { DatePipe } from "@angular/common";
import { forkJoin } from "rxjs";
import { AuthService } from "../../core/services/auth.service";
import { Lesson, LessonInput, LessonService, MOCK_STUDENT_ID, toISODate } from "../lessons/lessons.service";
import { Student, StudentService } from "../students/students.service";
import { AvailabilitySlot, CalendarService, addDays, getMonday} from "./calendar.service";
import { LoadingComponent } from "../../shared/components/loading/loading.component";
import { CalendarViewComponent, SlotClick } from "./components/calendarView/calendarView.component";
import { ScheduleLessonComponent } from "./components/scheduleLesson/scheduleLesson.component";
import { LessonDetailComponent } from "../lessons/components/lessonDetail/lessonDetail.component";

@Component({
    selector: 'app-calendar',
    standalone: true,
    imports: [DatePipe, LoadingComponent, CalendarViewComponent, ScheduleLessonComponent, LessonDetailComponent],
    templateUrl: './calendar.component.html',
    styleUrl: './calendar.component.css',
})

export class CalendarComponent {
    auth = inject(AuthService);
    private lessonsService = inject(LessonService);
    private calendarService = inject(CalendarService);
    private studentService = inject(StudentService);

    weekStart = signal(getMonday(new Date()));
    weekEnd = computed(() => addDays(this.weekStart(), 6));

    lessons = signal<Lesson[]>([]);
    availability = signal<AvailabilitySlot[]>([]);
    students = signal<Student[]>([]);

    loading = signal(true);
    saving = signal(false);
    showAvailability = signal(true);

    scheduling = signal<SlotClick | null>(null);
    viewing = signal<Lesson | null>(null);

    constructor() {
        this.load();
        if (this.auth.isTutor()){
            this.studentService.getAll().subscribe(list => this.students.set(list));
        }
    }
    load(): void {
        const studentId = this.auth.isStudent() ? MOCK_STUDENT_ID : undefined;
        forkJoin({
            lessons: this.lessonsService.getAll(studentId),
            availability: this.calendarService.getAvailability(),
        }).subscribe(({lessons, availability }) => {
            this.lessons.set(lessons);
            this.availability.set(availability);
            this.loading.set(false);
        })
    }

    prevWeek(): void { this.weekStart.update(d => addDays(d, -7)); }
    nextWeek(): void { this.weekStart.update(d => addDays(d, 7)); }
    goToday(): void { this.weekStart.set(getMonday(new Date())); }

    toggleAvailability(event: Event): void {
        this.showAvailability.set((event.target as HTMLInputElement).checked);
    }

    openSchedule(slot: SlotClick): void {
        this.scheduling.set(slot);
    }

    openScheduleToday(): void {
        this.scheduling.set ({ date: toISODate(new Date()), time: "10:00"});
    }

    save(data: LessonInput): void{
        this.saving.set(true);
        this.lessonsService.create(data).subscribe({
            next: () => {
                this.saving.set(false);
                this.scheduling.set(null);
                this.load();
            },
            error: () => this.saving.set(false),
        });
    }
}