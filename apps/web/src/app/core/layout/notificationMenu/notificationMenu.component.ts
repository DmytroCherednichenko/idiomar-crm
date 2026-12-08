import { Component, ElementRef, HostListener, inject, signal } from "@angular/core"
import { DatePipe } from "@angular/common"
import { NotificationService } from "../../services/notification.service"
import { LanguageService } from "../../services/language.service"

@Component({
    selector: 'app-notification-menu',
    standalone: true,
    imports: [DatePipe],
    templateUrl: './notification-menu.component.html',
    styleUrl: './notification-menu.component.css',
})

export class NotificationMenuComponent {
    notifications = inject(NotificationService);
    lang = inject(LanguageService);
    private host = inject(ElementRef<HTMLElement>);

    open = signal(false);

    toggle(): void {
        this.open.update(v => !v);
    }

    @HostListener("document:click", ["$event"])
    onDocumentClick(event: MouseEvent): void{
        if(!this.host.nativeElement.contains(event.target)){
            this.open.set(false);
        }
    }
}