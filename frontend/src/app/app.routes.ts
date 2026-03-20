import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './guards/auth.guard';
import { UserRole } from './models/models';

export const routes: Routes = [
  { path: '', redirectTo: '/dashboard', pathMatch: 'full' },
  {
    path: 'login',
    loadComponent: () =>
      import('./auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'mfa-verify',
    loadComponent: () =>
      import('./auth/mfa-verify/mfa-verify.component').then((m) => m.MfaVerifyComponent),
  },
  {
    path: 'dashboard',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./dashboard/dashboard.component').then((m) => m.DashboardComponent),
  },
  {
    path: 'mfa-setup',
    loadComponent: () =>
      import('./auth/mfa-setup/mfa-setup.component').then((m) => m.MfaSetupComponent),
  },
  {
    path: 'employees',
    canActivate: [authGuard, roleGuard([UserRole.ADMIN, UserRole.HR_MANAGER])],
    loadComponent: () =>
      import('./employees/employees.component').then((m) => m.EmployeesComponent),
  },
  {
    path: 'audit-logs',
    canActivate: [authGuard, roleGuard([UserRole.ADMIN, UserRole.HR_MANAGER])],
    loadComponent: () =>
      import('./audit-logs/audit-logs.component').then((m) => m.AuditLogsComponent),
  },
  {
    path: 'my-activity',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./audit-logs/my-activity.component').then((m) => m.MyActivityComponent),
  },
  { path: '**', redirectTo: '/dashboard' },
];
