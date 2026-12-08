import { Component, input } from "@angular/core";
import { timeToMinutes } from "../../../lessons/lessons.service";
import { AvailabilitySlot, CAL_HOUR_PX, CAL_START_HOUR} from "../../calendar.service";

@Component({
  selector: 'app-availability-overlay',
  standalone: true,
  templateUrl: './availabilityOverlay.component.html',
  styleUrl: './availabilityOverlay.component.css',
})

export class AvailabilityOverlayComponent {
    slots = input<AvailabilitySlot[]>([]);

    top(s: AvailabilitySlot): number {
        return ((timeToMinutes(s.start) - CAL_START_HOUR*60)/60) -CAL_HOUR_PX;
    }

    height(s: AvailabilitySlot): number {
        return ((timeToMinutes(s.end) - timeToMinutes(s.start)) /60) *CAL_HOUR_PX;
    }
}