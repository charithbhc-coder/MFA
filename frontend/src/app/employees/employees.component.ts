import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../services/auth.service';
import { User } from '../models/models';
import { environment } from '../../environments/environment';

@Component({
  selector: 'app-employees',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
<div class="emp-shell">
  <div class="page-header">
    <div>
      <button class="back-btn" (click)="router.navigate(['/dashboard'])">← Dashboard</button>
      <h1>Employees</h1>
      <p>{{ employees.length }} team members</p>
    </div>
  </div>

  <div class="filters-bar">
    <input class="filter-input" type="text" placeholder="Search name or email..." [(ngModel)]="search" />
    <select class="filter-select" [(ngModel)]="filterDept">
      <option value="">All Departments</option>
      <option *ngFor="let d of departments" [value]="d">{{ d }}</option>
    </select>
    <select class="filter-select" [(ngModel)]="filterMfa">
      <option value="">All MFA Status</option>
      <option value="enabled">MFA Enabled</option>
      <option value="disabled">MFA Disabled</option>
    </select>
  </div>

  <div class="loading-msg" *ngIf="loading">Loading employees...</div>

  <div class="employees-grid" *ngIf="!loading">
    <div class="emp-card" *ngFor="let emp of filteredEmployees" (click)="selectedEmployee = emp">
      <div class="emp-avatar" [style.background]="getRoleColor(emp.role) + '20'" [style.color]="getRoleColor(emp.role)">
        {{ emp.firstName.charAt(0) }}{{ emp.lastName.charAt(0) }}
      </div>
      <div class="emp-info">
        <h4>{{ emp.firstName }} {{ emp.lastName }}</h4>
        <p class="emp-position">{{ emp.position }}</p>
        <p class="emp-dept">{{ emp.department }}</p>
      </div>
      <div class="emp-badges">
        <span class="role-badge" [style.background]="getRoleColor(emp.role) + '15'" [style.color]="getRoleColor(emp.role)">
          {{ emp.role.replace('_',' ') }}
        </span>
        <span class="mfa-badge" [class.on]="emp.mfaEnabled" [class.off]="!emp.mfaEnabled">
          {{ emp.mfaEnabled ? '🔐 MFA' : '⚠️ No MFA' }}
        </span>
        <span class="active-badge" [class.active]="emp.isActive">{{ emp.isActive ? 'Active' : 'Inactive' }}</span>
      </div>
    </div>
  </div>

  <!-- Detail Panel -->
  <div class="detail-overlay" *ngIf="selectedEmployee" (click)="selectedEmployee = null">
    <div class="detail-panel" (click)="$event.stopPropagation()">
      <button class="close-btn" (click)="selectedEmployee = null">✕</button>
      <div class="detail-avatar" [style.background]="getRoleColor(selectedEmployee.role) + '20'" [style.color]="getRoleColor(selectedEmployee.role)">
        {{ selectedEmployee.firstName.charAt(0) }}{{ selectedEmployee.lastName.charAt(0) }}
      </div>
      <h2>{{ selectedEmployee.firstName }} {{ selectedEmployee.lastName }}</h2>
      <p class="detail-position">{{ selectedEmployee.position }}</p>

      <div class="detail-grid">
        <div class="detail-field"><label>Email</label><span>{{ selectedEmployee.email }}</span></div>
        <div class="detail-field"><label>Department</label><span>{{ selectedEmployee.department }}</span></div>
        <div class="detail-field"><label>Role</label><span>{{ selectedEmployee.role.replace('_',' ') }}</span></div>
        <div class="detail-field"><label>Phone</label><span>{{ selectedEmployee.phone || '—' }}</span></div>
        <div class="detail-field"><label>MFA</label>
          <span [style.color]="selectedEmployee.mfaEnabled ? '#4ade80' : '#f87171'">
            {{ selectedEmployee.mfaEnabled ? '✓ Enabled' : '✗ Not enabled' }}
          </span>
        </div>
        <div class="detail-field"><label>Status</label>
          <span [style.color]="selectedEmployee.isActive ? '#4ade80' : '#f87171'">
            {{ selectedEmployee.isActive ? 'Active' : 'Inactive' }}
          </span>
        </div>
        <div class="detail-field"><label>Last Login</label>
          <span>{{ selectedEmployee.lastLoginAt ? (selectedEmployee.lastLoginAt | date:'MMM d, y h:mm a') : 'Never' }}</span>
        </div>
        <div class="detail-field"><label>Last IP</label><code>{{ selectedEmployee.lastLoginIp || '—' }}</code></div>
        <div class="detail-field"><label>Member Since</label>
          <span>{{ selectedEmployee.createdAt | date:'MMMM y' }}</span>
        </div>
      </div>
    </div>
  </div>
</div>
  `,
  styles: [`
    @import url('https://fonts.googleapis.com/css2?family=Syne:wght@700&family=DM+Sans:wght@400;500&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }

    .emp-shell {
      min-height:100vh; background:#09090b; font-family:'DM Sans',sans-serif;
      color:#e2e8f0; padding:32px;
      @media(max-width:768px){padding:16px;}
    }

    .page-header { margin-bottom:24px;
      h1 { font-family:'Syne',sans-serif; font-size:26px; font-weight:700; color:#f1f5f9; margin-bottom:4px; }
      p  { color:#475569; font-size:14px; }
    }

    .back-btn {
      background:none; border:none; color:#6366f1; cursor:pointer; font-size:13px;
      font-family:'DM Sans',sans-serif; margin-bottom:8px; display:block; padding:0;
      &:hover{text-decoration:underline;}
    }

    .filters-bar { display:flex; gap:10px; flex-wrap:wrap; margin-bottom:24px; }
    .filter-input {
      background:#111827; border:1px solid #1e293b; border-radius:8px;
      padding:9px 12px; color:#e2e8f0; font-size:13px; font-family:'DM Sans',sans-serif;
      outline:none; flex:1; min-width:200px;
      &::placeholder{color:#334155;} &:focus{border-color:#6366f1;}
    }
    .filter-select {
      background:#111827; border:1px solid #1e293b; border-radius:8px;
      padding:9px 12px; color:#e2e8f0; font-size:13px; font-family:'DM Sans',sans-serif;
      outline:none; option{background:#111827;}
    }

    .loading-msg { color:#475569; font-size:14px; padding:20px 0; }

    .employees-grid {
      display:grid; grid-template-columns:repeat(auto-fill,minmax(300px,1fr)); gap:16px;
    }

    .emp-card {
      background:#0d1117; border:1px solid #1e293b; border-radius:14px;
      padding:20px; cursor:pointer; transition:all 0.2s;
      &:hover{border-color:rgba(99,102,241,0.4); transform:translateY(-2px); box-shadow:0 8px 24px rgba(0,0,0,0.3);}
    }

    .emp-avatar {
      width:52px; height:52px; border-radius:50%;
      display:flex; align-items:center; justify-content:center;
      font-family:'Syne',sans-serif; font-size:18px; font-weight:700;
      margin-bottom:14px;
    }

    .emp-info {
      margin-bottom:14px;
      h4 { font-family:'Syne',sans-serif; font-size:16px; font-weight:700; color:#f1f5f9; margin-bottom:3px; }
      .emp-position { font-size:13px; color:#94a3b8; margin-bottom:2px; }
      .emp-dept { font-size:12px; color:#475569; }
    }

    .emp-badges { display:flex; gap:6px; flex-wrap:wrap; }

    .role-badge {
      font-size:11px; font-weight:600; padding:3px 9px;
      border-radius:100px; text-transform:capitalize;
    }

    .mfa-badge {
      font-size:11px; padding:3px 9px; border-radius:100px;
      &.on  { background:rgba(74,222,128,0.1); color:#4ade80; }
      &.off { background:rgba(248,113,113,0.1); color:#f87171; }
    }

    .active-badge {
      font-size:11px; padding:3px 9px; border-radius:100px;
      &.active { background:rgba(74,222,128,0.1); color:#4ade80; }
      background:rgba(100,116,139,0.1); color:#64748b;
    }

    /* Detail Overlay */
    .detail-overlay {
      position:fixed; inset:0; background:rgba(0,0,0,0.7);
      display:flex; align-items:center; justify-content:center;
      z-index:200; backdrop-filter:blur(4px); padding:20px;
    }

    .detail-panel {
      background:#111827; border:1px solid #1e293b; border-radius:20px;
      padding:36px; width:100%; max-width:500px; position:relative;
      .close-btn {
        position:absolute; top:16px; right:16px;
        background:none; border:none; color:#64748b; cursor:pointer;
        font-size:18px; &:hover{color:#94a3b8;}
      }
      h2 { font-family:'Syne',sans-serif; font-size:22px; font-weight:700; color:#f1f5f9; margin-bottom:4px; }
      .detail-position { color:#64748b; font-size:14px; margin-bottom:24px; }
    }

    .detail-avatar {
      width:72px; height:72px; border-radius:50%;
      display:flex; align-items:center; justify-content:center;
      font-family:'Syne',sans-serif; font-size:26px; font-weight:700;
      margin-bottom:16px;
    }

    .detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:14px; }

    .detail-field {
      label { display:block; font-size:11px; color:#475569; text-transform:uppercase; letter-spacing:0.5px; margin-bottom:4px; }
      span,code { font-size:13px; color:#94a3b8; }
      code { font-family:monospace; background:#0f172a; padding:2px 6px; border-radius:4px; }
    }
  `],
})
export class EmployeesComponent implements OnInit {
  employees: User[] = [];
  selectedEmployee: User | null = null;
  loading = false;
  search = '';
  filterDept = '';
  filterMfa = '';

  constructor(
    private http: HttpClient,
    private auth: AuthService,
    public router: Router,
  ) {}

  ngOnInit() {
    this.loading = true;
    this.http.get<User[]>(`${environment.apiUrl}/employees`).subscribe({
      next: (data) => { this.employees = data; this.loading = false; },
      error: () => { this.loading = false; },
    });
  }

  get departments(): string[] {
    return [...new Set(this.employees.map(e => e.department).filter(Boolean) as string[])];
  }

  get filteredEmployees(): User[] {
    return this.employees.filter(e => {
      const matchSearch = !this.search ||
        `${e.firstName} ${e.lastName} ${e.email}`.toLowerCase().includes(this.search.toLowerCase());
      const matchDept = !this.filterDept || e.department === this.filterDept;
      const matchMfa = !this.filterMfa ||
        (this.filterMfa === 'enabled' ? e.mfaEnabled : !e.mfaEnabled);
      return matchSearch && matchDept && matchMfa;
    });
  }

  getRoleColor(role: string): string {
    const map: any = { admin: '#f87171', hr_manager: '#fbbf24', employee: '#34d399' };
    return map[role] || '#818cf8';
  }
}
