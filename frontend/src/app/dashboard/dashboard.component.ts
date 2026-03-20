import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { AuditLogService } from '../services/audit-log.service';
import { User, UserRole, AuditLog } from '../models/models';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
})
export class DashboardComponent implements OnInit {
  user: User | null = null;
  UserRole = UserRole;
  recentLogs: AuditLog[] = [];
  payslips: any[] = [];
  leaves: any = null;
  loadingPayslips = false;
  loadingLogs = false;
  sidebarOpen = false;

  stats = { employees: 0, pendingLeaves: 3, mfaEnabled: 0, activeUsers: 0 };

  navItems = [
    { label: 'Dashboard', icon: '⊞', route: '/dashboard', roles: [UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.EMPLOYEE] },
    { label: 'Employees', icon: '👥', route: '/employees', roles: [UserRole.ADMIN, UserRole.HR_MANAGER] },
    { label: 'Audit Logs', icon: '📋', route: '/audit-logs', roles: [UserRole.ADMIN, UserRole.HR_MANAGER] },
    { label: 'My Activity', icon: '🕐', route: '/my-activity', roles: [UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.EMPLOYEE] },
    { label: 'MFA Setup', icon: '🔐', route: '/mfa-setup', roles: [UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.EMPLOYEE] },
  ];

  constructor(
    private auth: AuthService,
    private auditSvc: AuditLogService,
    private router: Router,
    private http: HttpClient,
  ) {}

  ngOnInit() {
    this.user = this.auth.currentUser;
    this.loadDashboard();
  }

  get visibleNav() {
    return this.navItems.filter(n => n.roles.includes(this.user?.role as UserRole));
  }

  get greeting(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }

  get roleLabel(): string {
    const map: any = { admin: 'Administrator', hr_manager: 'HR Manager', employee: 'Employee' };
    return map[this.user?.role || ''] || this.user?.role || '';
  }

  get roleColor(): string {
    const map: any = { admin: '#f87171', hr_manager: '#fbbf24', employee: '#34d399' };
    return map[this.user?.role || ''] || '#6366f1';
  }

  loadDashboard() {
    const userId = this.user?.id;
    if (!userId) return;

    // Load recent activity
    this.loadingLogs = true;
    const logCall = this.isAdminOrHR
      ? this.auditSvc.getLogs({ limit: 5, page: 1 })
      : this.auditSvc.getMyLogs({ limit: 5, page: 1 });

    logCall.subscribe({
      next: (res) => { this.recentLogs = res.data; this.loadingLogs = false; },
      error: () => { this.loadingLogs = false; },
    });

    // Load payslips
    this.loadingPayslips = true;
    this.http.get<any[]>(`${environment.apiUrl}/employees/${userId}/payslips`).subscribe({
      next: (data) => { this.payslips = data.slice(0, 3); this.loadingPayslips = false; },
      error: () => { this.loadingPayslips = false; },
    });

    // Load leave balance
    this.http.get<any>(`${environment.apiUrl}/employees/${userId}/leaves`).subscribe({
      next: (data) => { this.leaves = data; },
      error: () => {},
    });

    // HR/Admin stats
    if (this.isAdminOrHR) {
      this.http.get<any[]>(`${environment.apiUrl}/employees`).subscribe({
        next: (users) => {
          this.stats.employees = users.length;
          this.stats.mfaEnabled = users.filter((u: any) => u.mfaEnabled).length;
          this.stats.activeUsers = users.filter((u: any) => u.isActive).length;
        },
        error: () => {},
      });
    }
  }

  get isAdminOrHR(): boolean {
    return this.user?.role === UserRole.ADMIN || this.user?.role === UserRole.HR_MANAGER;
  }

  severityClass(s: string): string {
    const map: any = { info: 'info', warning: 'warn', error: 'err', critical: 'crit' };
    return map[s] || 'info';
  }

  formatAction(s: string): string {
    return s ? s.replace(/_/g, ' ') : '';
  }

  logout() { this.auth.logout(); }
  navigate(route: string) { this.router.navigate([route]); this.sidebarOpen = false; }
}
