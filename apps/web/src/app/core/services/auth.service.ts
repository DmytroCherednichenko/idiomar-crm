import { Injectable, computed, signal } from "@angular/core";
import { Router } from "@angular/router";
import { Observable, of, throwError, delay, tap} from "rxjs";

export type Role = "tutor" | "student";

export interface User {
    id: number;
    name: string;
    email: string;
    role: Role;
}

export interface LoginResponse {
    token: string;
    user: User;
}

const MOCK_USERS: (User & { password: string })[] = [
  { id: 1, name: 'Laura Tutor', email: 'tutor@idiomar.com', password: '1234', role: 'tutor' },
  { id: 2, name: 'Juan Alumno', email: 'alumno@idiomar.com', password: '1234', role: 'student' },
];

const TOKEN_KEY = "idiomar_token";
const USER_KEY = "idiomar_user";

@Injectable({ providedIn: "root"})
export class AuthService{

    private _user = signal<User | null>(this.loadUser());

    readonly user = this._user.asReadonly();
    readonly isLoggedIn = computed(() => !!this._user());
    readonly isTutor = computed (() => this._user()?.role === "tutor");
    readonly isStudent = computed(() => this._user()?.role === "student");

    constructor (private router: Router) {}

    login (email: string, password: string): Observable<LoginResponse>{
        const found = MOCK_USERS.find(u => u.email === email && u.password === password);
        if (!found){
            return throwError(() => Error("Credenciales invalidas"));
        }
        const { password: _, ...user} = found;
        const response: LoginResponse = { token: "mock-token-${user.id}", user};

        return of (response).pipe(
            delay(500),
            tap(res =>{
                localStorage.setItem(TOKEN_KEY, res.token);
                localStorage.setItem(USER_KEY,  JSON.stringify(res.user));
                this._user.set(res.user);
            })
        );
    }

    logout(): void{
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        this._user.set(null);
        this.router.navigate(["/login"]);
    }

    updateUser(changes: Partial<Pick<User, 'name' | 'email'>>): void {
        const current = this._user();
        if (!current) return;
        const updated: User = { ...current, ...changes };
        localStorage.setItem(USER_KEY, JSON.stringify(updated));
        this._user.set(updated);
    }

    getToken(): string | null{
        return localStorage.getItem(TOKEN_KEY);
    }

    private loadUser(): User | null {
        try{
            const raw = localStorage.getItem(USER_KEY);
            return raw ? (JSON.parse(raw) as User) :null;
        }catch{
            return null;
        }
    }
}

























