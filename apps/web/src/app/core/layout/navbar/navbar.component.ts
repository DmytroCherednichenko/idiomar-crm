import { Component, computed, inject } from "@angular/core";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { AuthService, Role } from "../../services/auth.service";
import { LanguageService, Lang } from "../../services/language.service";
import { NotificationMenuComponent } from "../notificationMenu/notificationMenu.component";


interface NavItem {
    path: string;
    labelKey: string;
    roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  { path: '/dashboard', labelKey: 'nav.dashboard', roles: ['tutor', 'student'] },
  { path: '/calendar', labelKey: 'nav.calendar', roles: ['tutor', 'student'] },
  { path: '/students', labelKey: 'nav.students', roles: ['tutor'] },
  { path: '/lessons', labelKey: 'nav.lessons', roles: ['tutor', 'student'] },
  { path: '/homework', labelKey: 'nav.homework', roles: ['tutor', 'student'] },
  { path: '/vocabulary', labelKey: 'nav.vocabulary', roles: ['tutor', 'student'] },
  { path: '/billing', labelKey: 'nav.billing', roles: ['tutor', 'student'] },
  { path: '/profile', labelKey: 'nav.profile', roles: ['tutor', 'student'] },
];

@Component({
    selector: 'app-navbar',
    standalone: true,
    imports: [RouterLink, RouterLinkActive, NotificationMenuComponent],
    templateUrl: './navbar.component.html',
    styleUrl: './navbar.component.css',
})

export class NavbarComponent{
    auth = inject(AuthService);
    lang = inject(LanguageService);

    items = computed(() => {
        const role = this.auth.user()?.role;
        return NAV_ITEMS.filter(i => role && i.roles.includes(role));
    });

    onLangChange(event: Event): void {
        this.lang.setLang((event.target as HTMLSelectElement).value as Lang);
    }

    logout(): void {
        this.auth.logout();
    }
}