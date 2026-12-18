import { Component, computed, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Lesson, minutesToTime, timeToMinutes, toISODate } from '../../../lessons/lessons.service';
import {
  AvailabilitySlot,
  CAL_END_HOUR,
  CAL_HOUR_PX,
  CAL_START_HOUR,
  addDays,
} from '../../calendar.service';
import { AvailabilityOverlayComponent } from '../availabilityOverlay/availabilityOverlay.component';

export interface SlotClick {
  date: string;
  time: string;
}

@Component({
  selector: 'app-calendar-view',
  standalone: true,
  imports: [DatePipe, AvailabilityOverlayComponent],
  templateUrl: './calendarView.component.html',
  styleUrl: './calendarView.component.css',
})
export class CalendarViewComponent {
  weekStart = input.required<Date>();
  lessons = input<Lesson[]>([]);
  availability = input<AvailabilitySlot[]>([]);
  showAvailability = input(true);
  canSchedule = input(false);
  showStudent = input(false);

  slotClick = output<SlotClick>();
  lessonClick = output<Lesson>();

  readonly hourPx = CAL_HOUR_PX;
  readonly bodyHeight = (CAL_END_HOUR - CAL_START_HOUR) * CAL_HOUR_PX;
  readonly hours = Array.from(
    { length: CAL_END_HOUR - CAL_START_HOUR },
    (_, i) => CAL_START_HOUR + i,
  );

  days = computed(() => {
    const todayIso = toISODate(new Date());
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(this.weekStart(), i);
      const iso = toISODate(date);
      return {
        date,
        iso,
        isToday: iso === todayIso,
        slots: this.availability().filter((a) => a.weekday === date.getDay()),
        lessons: this.lessons().filter((l) => l.date === iso && l.status !== 'cancelled'),
      };
    });
  });

  top(l: Lesson): number {
    return ((timeToMinutes(l.startTime) - CAL_START_HOUR * 60) / 60) * CAL_HOUR_PX;
  }

  height(l: Lesson): number {
    return (l.duration / 60) * CAL_HOUR_PX;
  }

  onColumnKeydown(event: KeyboardEvent, iso: string): void {
    event.preventDefault();
    if (!this.canSchedule()) return;
    this.slotClick.emit({ date: iso, time: minutesToTime(CAL_START_HOUR * 60) });
  }

  onColumnClick(event: MouseEvent, iso: string): void {
    if (!this.canSchedule()) return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const y = event.clientY - rect.top;
    const minutes = CAL_START_HOUR * 60 + Math.floor(((y / CAL_HOUR_PX) * 60) / 30) * 30;
    this.slotClick.emit({ date: iso, time: minutesToTime(minutes) });
  }
}
