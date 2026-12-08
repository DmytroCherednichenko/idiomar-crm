import { Component, computed, input, output } from "@angular/core";
import { DatePipe } from "@angular/common";
import { Lesson, STATUS_LABELS, timeToMinutes, minutesToTime } from "../../lessons.service";

@Component({
  selector: 'app-lesson-card',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './lesson-card.component.html',
  styleUrl: './lesson-card.component.css',
})

export class LessonCardComponent {
    lesson= input.required<Lesson>();
    select = output<Lesson>();

    statusLabel = computed(() => STATUS_LABELS[this.lesson().status]);
    endTime = computed(() => minutesToTime(timeToMinutes(this.lesson().startTime) + this.lesson().duration));
}