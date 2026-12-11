import { Component, computed, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import {
  Lesson,
  LessonService,
  LessonStatus,
  STATUS_LABELS,
  minutesToTime,
  timeToMinutes,
} from '../../lessons.service';

@Component({
  selector: 'app-lesson-detail',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './lessonDetail.component.html',
  styleUrl: './lessonDetail.component.css',
})
export class LessonDetailComponent {
  lesson = input.required<Lesson>();
  canEdit = input(false);

  back = output<void>();
  edit = output<void>();
  remove = output<void>();
  statusChange = output<LessonStatus>();

  statusLabel = computed(() => STATUS_LABELS[this.lesson().status]);
  endTime = computed(() =>
    minutesToTime(timeToMinutes(this.lesson().startTime) + this.lesson().duration),
  );
}
