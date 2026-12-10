import { Component, input } from "@angular/core";

@Component({
    selector: 'app-empty-state',
    standalone: true,
    templateUrl: './emptyState.component.html',
    styleUrl: './emptyState.component.css',
})

export class EmptyStateComponent {
    icon = input('📭');
    title = input('No hay datos');
    description = input('');
}