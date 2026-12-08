import { Component, input } from "@angular/core";

@Component({
    selector: 'app-empty-state',
    standalone: true,
    templateUrl: './empty-state.component.html',
    styleUrl: './empty-state.component.css',
})

export class EmptyStateComponent {
    icon = input('📭');
    title = input('No hay datos');
    description = input('');
}