import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { AuditLogService, AuditQuery } from '../services/audit-log.service';
import { AuditLog, AuditStats, UserRole } from '../models/models';

@Component({
  selector: 'app-audit-logs',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
<div class="audit-shell">
  <div class="audit-header">
    <div>
      <button class="back-btn" (click)="router.navigate(['/dashboard'])">← Dashboard</button>
      <h1>Audit Logs</h1>
      <p>Complete security and activity audit trail</p>
    </div>
    <div class="header-meta">
      <span class="total-badge" *ngIf="total">{{ total | number }} records</span>
    </div>
  </div>

  <!-- Stats Row -->
  <div class="stats-row" *ngIf="stats">
    <div class="stat-pill"><span class="sp-val">{{ stats.totalLogs | number }}</span><span class="sp-label">Total Events</span></div>
    <div class="stat-pill"><span class="sp-val">{{ stats.todayLogs }}</span><span class="sp-label">Today</span></div>
    <div class="stat-pill warn"><span class="sp-val">{{ stats.failedLogins }}</span><span class="sp-label">Failed Logins</span></div>
    <div class="stat-pill crit"><span class="sp-val">{{ stats.criticalEvents }}</span><span class="sp-label">Critical</span></div>
    <div class="stat-pill green"><span class="sp-val">{{ stats.mfaEvents }}</span><span class="sp-label">MFA Enabled</span></div>
  </div>

  <!-- Filters -->
  <div class="filters-bar">
    <input class="filter-input" type="text" placeholder="Search email, action..." [(ngModel)]="query.search" (ngModelChange)="onSearch()" />
    <select class="filter-select" [(ngModel)]="query.severity" (change)="loadLogs()">
      <option value="">All Severity</option>
      <option value="info">Info</option>
      <option value="warning">Warning</option>
      <option value="error">Error</option>
      <option value="critical">Critical</option>
    </select>
    <select class="filter-select" [(ngModel)]="query.success" (change)="loadLogs()">
      <option [ngValue]="undefined">All Results</option>
      <option [ngValue]="true">Success</option>
      <option [ngValue]="false">Failed</option>
    </select>
    <input class="filter-input date" type="date" [(ngModel)]="query.startDate" (change)="loadLogs()" placeholder="From" />
    <input class="filter-input date" type="date" [(ngModel)]="query.endDate" (change)="loadLogs()" placeholder="To" />
    <button class="btn-reset" (click)="resetFilters()">Reset</button>
  </div>

  <!-- Table -->
  <div class="table-wrap">
    <div class="loading-overlay" *ngIf="loading">
      <div class="spinner"></div>
    </div>
    <table class="audit-table">
      <thead>
        <tr>
          <th>Severity</th>
          <th>Action</th>
          <th>User</th>
          <th>Role</th>
          <th>IP Address</th>
          <th>Result</th>
          <th>Time</th>
          <th>Details</th>
        </tr>
      </thead>
      <tbody>
        <tr *ngFor="let log of logs" [class]="'row-' + getSeverityClass(log.severity)">
          <td>
            <span class="sev-badge" [class]="getSeverityClass(log.severity)">
              {{ log.severity }}
            </span>
          </td>
          <td><span class="action-text">{{ formatText(log.action) }}</span></td>
          <td><span class="email-text">{{ log.userEmail || '—' }}</span></td>
          <td><span class="role-text" *ngIf="log.userRole">{{ formatText(log.userRole) }}</span></td>
          <td><code class="ip-code">{{ log.ipAddress || '—' }}</code></td>
          <td>
            <span class="result-badge" [class.ok]="log.success" [class.fail]="!log.success">
              {{ log.success ? '✓ OK' : '✗ FAIL' }}
            </span>
          </td>
          <td><span class="time-text">{{ log.createdAt | date:'MMM d, h:mm:ss a' }}</span></td>
          <td>
            <button class="detail-btn" *ngIf="log.details || log.errorMessage" (click)="toggleDetail(log.id)">
              {{ expandedId === log.id ? '▲' : '▼' }}
            </button>
          </td>
        </tr>
        <tr *ngFor="let log of logs" class="detail-row" [class.visible]="expandedId === log.id">
          <td colspan="8" *ngIf="expandedId === log.id">
            <div class="detail-panel">
              <pre *ngIf="log.details">{{ log.details | json }}</pre>
              <p *ngIf="log.errorMessage" class="error-msg">Error: {{ log.errorMessage }}</p>
              <p *ngIf="log.userAgent" class="ua-text">UA: {{ log.userAgent }}</p>
            </div>
          </td>
        </tr>
        <tr *ngIf="logs.length === 0 && !loading">
          <td colspan="8" class="empty-row">No audit logs match your filters.</td>
        </tr>
      </tbody>
    </table>
  </div>

  <!-- Pagination -->
  <div class="pagination" *ngIf="totalPages > 1">
    <button [disabled]="currentPage === 1" (click)="goPage(currentPage - 1)">← Prev</button>
    <span>Page {{ currentPage }} of {{ totalPages }}</span>
    <button [disabled]="currentPage === totalPages" (click)="goPage(currentPage + 1)">Next →</button>
  </div>
</div>
  `,
  styles: [`
    @import url('https://fonts.googleapis.com/css2?family=Syne:wght@700&family=DM+Sans:wght@400;500&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }

    .audit-shell {
      min-height: 100vh;
      background: #09090b;
      font-family: 'DM Sans', sans-serif;
      color: #e2e8f0;
      padding: 32px;
      @media(max-width:768px){padding:16px;}
    }

    .audit-header {
      display: flex; align-items: flex-start; justify-content: space-between;
      margin-bottom: 24px;
      h1 { font-family:'Syne',sans-serif; font-size:28px; font-weight:700; color:#f1f5f9; margin-bottom:4px; }
      p { color:#475569; font-size:14px; }
    }

    .back-btn {
      background:none; border:none; color:#6366f1; cursor:pointer; font-size:13px;
      font-family:'DM Sans',sans-serif; margin-bottom:8px; display:block; padding:0;
      &:hover{text-decoration:underline;}
    }

    .total-badge {
      background:rgba(99,102,241,0.1); color:#818cf8;
      font-size:13px; padding:6px 14px; border-radius:100px; border:1px solid rgba(99,102,241,0.2);
    }

    .stats-row {
      display:flex; gap:12px; flex-wrap:wrap; margin-bottom:24px;
    }
    .stat-pill {
      background:#0d1117; border:1px solid #1e293b; border-radius:12px;
      padding:12px 18px; display:flex; flex-direction:column; align-items:center; gap:2px;
      &.warn { border-color:rgba(245,158,11,0.25); }
      &.crit { border-color:rgba(220,38,38,0.25); }
      &.green{ border-color:rgba(74,222,128,0.25); }
      .sp-val  { font-family:'Syne',sans-serif; font-size:22px; font-weight:700; color:#f1f5f9; }
      .sp-label{ font-size:11px; color:#475569; text-transform:uppercase; letter-spacing:0.4px; }
    }
    .warn .sp-val { color:#fbbf24; }
    .crit .sp-val { color:#f87171; }
    .green .sp-val{ color:#4ade80; }

    .filters-bar {
      display:flex; gap:10px; flex-wrap:wrap; margin-bottom:20px;
    }
    .filter-input {
      background:#111827; border:1px solid #1e293b; border-radius:8px;
      padding:9px 12px; color:#e2e8f0; font-size:13px; font-family:'DM Sans',sans-serif;
      outline:none; flex:1; min-width:160px;
      &::placeholder{color:#334155;}
      &:focus{border-color:#6366f1;}
      &.date{flex:0 0 auto; width:150px;}
    }
    .filter-select {
      background:#111827; border:1px solid #1e293b; border-radius:8px;
      padding:9px 12px; color:#e2e8f0; font-size:13px; font-family:'DM Sans',sans-serif;
      outline:none; cursor:pointer;
      option{background:#111827;}
    }
    .btn-reset {
      background:none; border:1px solid #1e293b; color:#64748b;
      border-radius:8px; padding:9px 14px; font-size:13px;
      font-family:'DM Sans',sans-serif; cursor:pointer;
      &:hover{border-color:#334155;color:#94a3b8;}
    }

    .table-wrap {
      background:#0d1117; border:1px solid #1e293b; border-radius:14px;
      overflow-x:auto; position:relative; margin-bottom:20px;
    }

    .loading-overlay {
      position:absolute; inset:0; background:rgba(9,9,11,0.7);
      display:flex; align-items:center; justify-content:center; z-index:10; border-radius:14px;
    }
    .spinner {
      width:28px;height:28px; border:2px solid #1e293b;
      border-top-color:#6366f1; border-radius:50%; animation:spin .7s linear infinite;
    }
    @keyframes spin{to{transform:rotate(360deg);}}

    .audit-table {
      width:100%; border-collapse:collapse;
      th {
        background:#111827; padding:12px 14px; font-size:11px; font-weight:600;
        color:#475569; text-transform:uppercase; letter-spacing:0.5px;
        text-align:left; border-bottom:1px solid #1e293b; white-space:nowrap;
      }
      td {
        padding:11px 14px; font-size:13px; border-bottom:1px solid #111827;
        vertical-align:middle;
      }
      tr:last-child td { border-bottom:none; }
      tr.row-warn { background:rgba(245,158,11,0.02); }
      tr.row-err  { background:rgba(248,113,113,0.02); }
      tr.row-crit { background:rgba(220,38,38,0.04); }
    }

    .sev-badge {
      font-size:11px; font-weight:600; padding:3px 9px; border-radius:100px;
      text-transform:uppercase; letter-spacing:0.3px;
      &.info { background:rgba(96,165,250,0.1); color:#60a5fa; }
      &.warning { background:rgba(245,158,11,0.1); color:#fbbf24; }
      &.error { background:rgba(248,113,113,0.1); color:#f87171; }
      &.critical { background:rgba(220,38,38,0.15); color:#fc8181; border:1px solid rgba(220,38,38,0.2); }
    }

    .action-text {
      color:#cbd5e1; font-size:12px; font-weight:500;
      text-transform:capitalize; max-width:160px; display:block;
    }
    .email-text { color:#94a3b8; font-size:12px; }
    .role-text  { color:#64748b; font-size:11px; text-transform:capitalize; }
    .ip-code    { background:#111827; color:#64748b; font-size:11px; padding:2px 6px; border-radius:4px; font-family:monospace; }
    .time-text  { color:#475569; font-size:11px; white-space:nowrap; }

    .result-badge {
      font-size:11px; font-weight:700; padding:3px 8px; border-radius:6px;
      &.ok  { background:rgba(74,222,128,0.1); color:#4ade80; }
      &.fail{ background:rgba(248,113,113,0.1); color:#f87171; }
    }

    .detail-btn {
      background:none; border:1px solid #1e293b; color:#64748b;
      border-radius:6px; padding:3px 8px; font-size:11px; cursor:pointer;
      &:hover{border-color:#334155;color:#94a3b8;}
    }

    .detail-row { display:none; &.visible{display:table-row;} }
    .detail-panel {
      background:#070d14; border-top:1px solid #1e293b; padding:14px 16px;
      pre { color:#94a3b8; font-size:12px; font-family:monospace; white-space:pre-wrap; }
      .error-msg { color:#f87171; font-size:13px; margin-top:6px; }
      .ua-text   { color:#475569; font-size:11px; margin-top:6px; }
    }

    .empty-row { text-align:center; color:#334155; padding:32px; }

    .pagination {
      display:flex; align-items:center; gap:14px; justify-content:center;
      button {
        background:#111827; border:1px solid #1e293b; color:#64748b;
        padding:8px 16px; border-radius:8px; font-size:13px;
        font-family:'DM Sans',sans-serif; cursor:pointer;
        &:hover:not(:disabled){border-color:#334155;color:#94a3b8;}
        &:disabled{opacity:0.3;cursor:not-allowed;}
      }
      span { color:#475569; font-size:14px; }
    }
  `],
})
export class AuditLogsComponent implements OnInit {
  logs: AuditLog[] = [];
  stats: AuditStats | null = null;
  loading = false;
  total = 0;
  currentPage = 1;
  limit = 20;
  expandedId: string | null = null;
  searchTimer: any;

  query: AuditQuery = { page: 1, limit: 20 };

  constructor(
    public auth: AuthService,
    private auditSvc: AuditLogService,
    public router: Router,
  ) {}

  ngOnInit() {
    this.loadLogs();
    this.loadStats();
  }

  loadLogs() {
    this.loading = true;
    this.query.page = this.currentPage;
    this.auditSvc.getLogs(this.query).subscribe({
      next: (res) => { this.logs = res.data; this.total = res.total; this.loading = false; },
      error: () => { this.loading = false; },
    });
  }

  loadStats() {
    this.auditSvc.getStats().subscribe({ next: (s) => { this.stats = s; } });
  }

  onSearch() {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => { this.currentPage = 1; this.loadLogs(); }, 400);
  }

  resetFilters() {
    this.query = { page: 1, limit: 20 };
    this.currentPage = 1;
    this.loadLogs();
  }

  toggleDetail(id: string) {
    this.expandedId = this.expandedId === id ? null : id;
  }

  goPage(p: number) { this.currentPage = p; this.loadLogs(); }

  get totalPages() { return Math.ceil(this.total / this.limit); }

  getSeverityClass(s: string): string {
    const map: any = { info: 'info', warning: 'warning', error: 'error', critical: 'critical' };
    return map[s] || 'info';
  }

  formatText(s: string): string {
    return s ? s.replace(/_/g, ' ') : '';
  }
}
