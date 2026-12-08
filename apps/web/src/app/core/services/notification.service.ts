import { Injectable, computed, signal } from "@angular/core";

export interface AppNotification {
    id: number;
    message: string;
    date: Date;
    read: boolean;
}

const MOCK_NOTIFICATIONS: AppNotification[] = [
  { id: 1, message: 'Nueva clase agendada para mañana 10:00', date: new Date(), read: false },
  { id: 2, message: 'Tarea "Past simple" entregada', date: new Date(), read: false },
  { id: 3, message: 'Pago de noviembre registrado', date: new Date(), read: true },
];

@Injectable({ providedIn: "root"})
export class NotificationService {
    private _items = signal<AppNotification[]>(MOCK_NOTIFICATIONS);

    readonly items = this._items.asReadonly();
    readonly unreadCount = computed(() => this._items().filter(n => !n.read).length);

    markAsRead(id: number): void{
        this._items.update(list => list.map(n => (n.id === id ? { ...n, read:true} : n)));
    }

    markAllAsRead(): void {
        this._items.update(list => list.map(n => ({ ...n, read: true })));
    } 
}