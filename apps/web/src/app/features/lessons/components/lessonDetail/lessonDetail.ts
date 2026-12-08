import { Component, computed, input, output } from "@angular/core";
import { DatePipe } from "@angular/common";
import { Lesson, LessonService, LessonStatus, STATUS_LABELS, minutesToTime, timeToMinutes } from "../../lessons.service";

@Component({
  selector: 'app-lesson-detail',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './lesson-detail.component.html',
  styleUrl: './lesson-detail.component.css',
})

export class LessonDetailComponent {
    lesson =input.required<Lesson>();
    canEdit = input(false);

    back =output<void>;
    edit =output<void>;
    remove =output<void>;
    statusChange =output<LessonStatus>();

    statusLabel = computed(() => STATUS_LABELS[this.lesson().status]);
    endtime = computed(() =>
        minutesToTime(timeToMinutes(this.lesson().startTime) + this.lesson().duration));
}
