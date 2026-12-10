import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { Lang, LanguageService } from '../../core/services/language.service';
import { ProfileService, SummaryItem } from './profile.service';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { LoadingComponent } from '../../shared/components/loading/loading.component';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const next = group.get('next')?.value;
  const confirm = group.get('confirm')?.value;
  return next === confirm ? null : { mismatch: true };
}

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [ReactiveFormsModule, AvatarComponent, LoadingComponent],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css',
})

export class ProfileComponent {
    private fb = inject(FormBuilder);
    private service = inject(ProfileService);
    auth = inject(AuthService);
    lang = inject(LanguageService);

    loading = signal(true);
    savingProfile = signal(false);
    savingPassword = signal(false);
    profileMsg = signal<string | null>(null);
    passwordMsg = signal<{ text: string; ok: boolean } | null>(null);
    summary = signal<SummaryItem[]>([]);

    profileForm = this.fb.nonNullable.group({
        name: ['', Validators.required],
        email: ['', [Validators.required, Validators.email]],
        phone: [''],
    });

    passwordForm = this.fb.nonNullable.group(
        {
            current: ['', Validators.required],
            next: ['', [Validators.required, Validators.minLength(4)]],
            confirm: ['', Validators.required],
        },
        { validators: passwordsMatch }
    );

    constructor() {
        const user = this.auth.user();
        if (!user) return;

        this.profileForm.patchValue({ name: user.name, email: user.email });

        this.service.getPhone(user.id).subscribe(phone => {
            this.profileForm.patchValue({ phone });
            this.loading.set(false);
        });
        this.service.getSummary(user.role).subscribe(items => this.summary.set(items));
    }

    saveProfile(): void {
        const user = this.auth.user();
        if (!user) return;
        if (this.profileForm.invalid) {
            this.profileForm.markAllAsTouched();
            return;
        }
        this.savingProfile.set(true);
        this.profileMsg.set(null);

        this.service.update(user.id, this.profileForm.getRawValue()).subscribe({
            next: data => {
                this.auth.updateUser({ name: data.name, email: data.email });
                this.savingProfile.set(false);
                this.profileMsg.set('Datos actualizados ✅');
            },
            error: () => this.savingProfile.set(false),
        });
    }

    changePassword(): void {
        const user = this.auth.user();
        if (!user) return;
        if (this.passwordForm.invalid) {
            this.passwordForm.markAllAsTouched();
            return;
        }
        this.savingPassword.set(true);
        this.passwordMsg.set(null);

        const { current, next } = this.passwordForm.getRawValue();
        this.service.changePassword(user.id, current, next).subscribe({
            next: () => {
                this.savingPassword.set(false);
                this.passwordForm.reset();
                this.passwordMsg.set({ text: 'Contraseña actualizada ✅', ok: true });
            },
            error: err => {
                this.savingPassword.set(false);
                this.passwordMsg.set({ text: err.message, ok: false });
            },
        });
    }

    onLangChange(event: Event): void {
        this.lang.setLang((event.target as HTMLSelectElement).value as Lang);
    }
}