import { Component, computed, input } from "@angular/core";

const COLORS = ['#2563eb', '#16a34a', '#d97706', '#9333ea', '#dc2626', '#0891b2'];

@Component({
    selector: 'app-avatar',
    standalone: true,
    templateUrl: './avatar.component.html',
    styleUrl: './avatar.component.css',    
})

export class AvatarComponent {
    name = input.required<string>();
    size = input(40);

    initials = computed(() =>
    this.name()
    .trim()
    .split(/\s+/)
    .slice(0,2)
    .map(part => part[0]?.toUpperCase() ?? "")
    .join("")
    );

    color = computed(() => {
        const hash = [...this.name()].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
        return COLORS[hash % COLORS.length];
    });
}