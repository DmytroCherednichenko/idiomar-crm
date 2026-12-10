import { Routes } from '@angular/router';
<<<<<<< HEAD
import { authGuard } from './core/guards/auth.guards';
import { tutorGuard } from './core/guards/tutor.guards';

export const routes: Routes = [
{
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login/login.component')
    .then(m => m.LoginComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./core/layout/mainLayout/mainLayout.component')
        .then(m => m.MainLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent),
      },
      {
        path: 'calendar',
        loadComponent: () =>
          import('./features/calendar/calendar.component').then(m => m.CalendarComponent),
      },
      {
        path: 'students',
        canActivate: [tutorGuard], // solo el tutor gestiona alumnos
        loadComponent: () =>
          import('./features/students/students.component').then(m => m.StudentsComponent),
      },
      {
        path: 'lessons',
        loadComponent: () =>
          import('./features/lessons/lesson.component').then(m => m.LessonComponent),
      },
      {
        path: 'homework',
        loadComponent: () =>
          import('./features/homework/homework.component').then(m => m.HomeworkComponent),
      },
      {
        path: 'vocabulary',
        loadComponent: () =>
          import('./features/vocabulary/vocabulary.component').then(m => m.VocabularyComponent),
      },
      {
        path: 'billing',
        loadComponent: () =>
          import('./features/billings/billings.component').then(m => m.BillingComponent),
      },
      {
        path: 'profile',
        loadComponent: () =>
          import('./features/profile/profile.component').then(m => m.ProfileComponent),
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
/*
*/
=======

export const routes: Routes = [];
>>>>>>> origin/main
