import { Component, input, output } from "@angular/core";
import { Student } from "../../students.service";
import { AvatarComponent } from "../../../../shared/components/avatar/avatar.component";

@Component({
     selector: 'app-student-detail',
    standalone: true,
    imports: [AvatarComponent],
    templateUrl: './studentDetail.component.html',
    styleUrl: './studentDetail.component.css', 
})

export class StudentDetailComponent {
    student = input.required<Student>();

    back = output<void>();
    edit = output<void>();
    remove = output<void>();
}