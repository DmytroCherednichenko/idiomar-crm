import { Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HW_STATUS_LABELS, Homework, isOverdue } from '../../homework.service';
import { EmptyStateComponent } from '../../../../shared/components/emptyState/emptyState.component';

@Component({
  selector: 'app-homework-list',
  standalone: true,
  imports: [DatePipe, EmptyStateComponent],
  templateUrl: './homeworkList.component.html',
  styleUrl: './homeworkList.component.css',
})
export class HomeworkListComponent {
  items = input<Homework[]>([]);
  showStudent = input(false);

  selected = output<Homework>();

  labels = HW_STATUS_LABELS;
  overdue = isOverdue;
}
