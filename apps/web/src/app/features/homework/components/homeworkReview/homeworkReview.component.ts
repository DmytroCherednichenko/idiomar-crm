import { Component, OnInit, computed, inject, input, output } from "@angular/core";
import { DatePipe } from "@angular/common";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { HW_STATUS_LABELS, Homework, HomeworkReview, isOverdue} from "../../homework.service";

@Component({
  selector: 'app-homework-review',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule],
  templateUrl: './homeworkReview.component.html',
  styleUrl: './homeworkReview.component.css',
})

export class HomeworkReviewComponent implements OnInit{
    private fb = inject(FormBuilder);

    homework = input.required<Homework>();
    lessonTitle = input<string | null>(null);
    isTutor = input(false);
    saving = input(false);

    back = output<void>();
    edit = output<void>();
    remove = output<void>();
    submitAnswer = output<string>();
    reviewed = output<HomeworkReview>();

    statusLabel = computed(() => HW_STATUS_LABELS[this.homework().status]);
    overdue = computed(() => isOverdue(this.homework()));

    answerForm = this.fb.nonNullable.group({
        answer: ['', Validators.required],
    });

    reviewForm = this.fb.group({
        feedback: this.fb.nonNullable.control('', Validators.required),
        grade: this.fb.control<number | null>(null, [Validators.min(0), Validators.max(10)]),
    });

    ngOnInit(): void {
        const h = this.homework();
        this.answerForm.patchValue({ answer: h.answer});
        this.reviewForm.patchValue({ feedback: h.feedback, grade: h.grade});
    }

    sendAnswer(): void {
        if(this.answerForm.invalid) {
            this.answerForm.markAllAsTouched();
            return;
        }
        this.submitAnswer.emit(this.answerForm.getRawValue().answer);
    }

    sendReview(): void {
        if (this.reviewForm.invalid) {
            this.reviewForm.markAllAsTouched();
            return;
        }
        const v = this.reviewForm.getRawValue();
        this.reviewed.emit({ feedback: v.feedback, grade: v.grade});
    }
}