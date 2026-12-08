import { Component, inject, signal} from "@angular/core";
import { AuthService } from "../../core/services/auth.service";
import { DatePipe } from "@angular/common";
import { DashboardData, DashboardService } from "./dashboard.service";
import { LoadingComponent } from "../../shared/components/loading/loading.component";
import { EmptyStateComponent } from "../../shared/components/emptyState/emptyState.component";
import { AvatarComponent } from "../../shared/components/avatar/avatar.component";

@Component({
    selector: 'app-dashboard',
    standalone: true,
    imports: [DatePipe, LoadingComponent, EmptyStateComponent, AvatarComponent],
    template: "./dashboard.component.html",
    styleUrl: "./dashboard.component.css",
})

export class DashboardComponent{
    auth = inject(AuthService);
    private service = inject(DashboardService);

    data = signal<DashboardData | null>(null);

    constructor() {
        const role = this.auth.user()?.role;
        if(role){
            this.service.getData(role).subscribe(d => this.data.set(d));
        }
    }
}