import { Injectable, signal } from "@angular/core";

export type Lang = "es" | "en";

const LANG_KEY = "idiomar_lang";

const DICT: Record<Lang, Record<string, string>> = {
  es: {
    'nav.dashboard': 'Inicio',
    'nav.calendar': 'Calendario',
    'nav.students': 'Alumnos',
    'nav.lessons': 'Clases',
    'nav.homework': 'Tareas',
    'nav.vocabulary': 'Vocabulario',
    'nav.billing': 'Pagos',
    'nav.profile': 'Perfil',
    'nav.logout': 'Salir',
    'notif.title': 'Notificaciones',
    'notif.empty': 'No tenés notificaciones',
    'notif.markAll': 'Marcar todas como leídas',
  },
  en: {
    'nav.dashboard': 'Home',
    'nav.calendar': 'Calendar',
    'nav.students': 'Students',
    'nav.lessons': 'Lessons',
    'nav.homework': 'Homework',
    'nav.vocabulary': 'Vocabulary',
    'nav.billing': 'Billing',
    'nav.profile': 'Profile',
    'nav.logout': 'Log out',
    'notif.title': 'Notifications',
    'notif.empty': 'No notifications',
    'notif.markAll': 'Mark all as read',
  },
};

@Injectable({ providedIn: "root"})
export class LanguageService {
    private _lang = signal<Lang>(this.load());
    readonly lang = this._lang.asReadonly();
    readonly available: Lang[] = ["es", "en"];

    t(key: string): string {
        return DICT[this._lang()][key] ?? key;
    }

    setLang(lang: Lang): void {
        localStorage.setItem(LANG_KEY, lang);
        this._lang.set(lang);
    }

    private load(): Lang{
        const saved = localStorage.getItem(LANG_KEY);
        return saved === "en" || saved === "es" ? saved : "es";
    }
}