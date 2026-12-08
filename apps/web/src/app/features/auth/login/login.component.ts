import { Component, inject, signal} from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { Router } from "@angular/router";
import { AuthService } from "../../../core/services/auth.service";

@Component({
    selector: "app-login",
    standalone: true,
    imports: [ReactiveFormsModule],
    templateUrl: "./login.component.html",
    styleUrl: "./login.component.css",
})

export class LoginComponent {
    private fb = inject(FormBuilder);
    private auth = inject(AuthService);
    private router = inject(Router);

    loading = signal(false);
    error = signal<string | null>(null);

    form = this.fb.nonNullable.group({
        email: ["", [Validators.required, Validators.email]],
        password: ["", [Validators.required, Validators.minLength(8)]],
    });

    submit(): void{
        if(this.form.invalid){
            this.form.markAllAsTouched();
            return;
        }
        this.loading.set(true);
        this.error.set(null);

        const { email, password } = this.form.getRawValue();
        this.auth.login(email, password).subscribe({
            next: () => this.router.navigate(["/dashboard"]),
            error: err => {
                this.error.set(err.message ?? "Error al iniciar sesion");
                this.loading.set(false);
            },
        });
    }
}