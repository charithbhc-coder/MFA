import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { AuditLogService } from '../services/audit-log.service';
import { AuditLog } from '../models/models';

@Component({
  selector: 'app-my-activity',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
<div class="activity-shell">
  <div class="page-header">
    <button class="back-btn" (click)="router.navigate(['/dashboard'])">← Dashboard</button>
    <h1>My Activity</h1>
    <p>Your personal security and activity log</p>
  </div>

  <div class="filters-bar">
    <input class="filter-input" type="text" placeholder="Search actions..." [(ngModel)]="search" (ngModelChange)="onSearch()" />
    <select class="filter-select" [(ngModel)]="filterSuccess" (change)="loadLogs()">
      <option [ngValue]="undefined">All Results</option>
      <option [ngValue]="true">Success</option>
      <option [ngValue]="false">Failed</option>
    </select>
  </div>

  <div class="log-feed">
    <div class="loading-msg" *ngIf="loading">Loading your activity...</div>
    <div *ngFor="let log of logs" class="feed-item" [class]="'sev-' + log.severity">
      <div class="feed-dot" [class]="log.severity"></div>
      <div class="feed-content">
        <div class="feed-top">
          <span class="feed-action">{{ formatAction(log.action) }}</span>
          <span class="feed-result ok" *ngIf="log.success">✓ Success</span>
          <span class="feed-result fail" *ngIf="!log.success">✗ Failed</span>
        </div>
        <div class="feed-meta">
          <span *ngIf="log.ipAddress">IP: {{ log.ipAddress }}</span>
          <span class="sev-tag" [class]="log.severity">{{ log.severity }}</span>
          <span>{{ log.createdAt | date:'MMMM d, y · h:mm a' }}</span>
        </div>
        <div class="feed-error" *ngIf="log.errorMessage">{{ log.errorMessage }}</div>
      </div>
    </div>

    <div class="empty-state" *ngIf="!loading && logs.length === 0">
      <p>No activity found.</p>
    </div>
  </div>

  <div class="pagination" *ngIf="totalPages > 1">
    <button [disabled]="page === 1" (click)="goPage(page - 1)">← Prev</button>
    <span>Page {{ page }} of {{ totalPages }}</span>
    <button [disabled]="page === totalPages" (click)="goPage(page + 1)">Next →</button>
  </div>
</div>
  `,
  styles: [`
    @import url('https://fonts.googleapis.com/css2?family=Syne:wght@700&family=DM+Sans:wght@400;500&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }

    .activity-shell {
      min-height:100vh; background:#09090b; font-family:'DM Sans',sans-serif;
      color:#e2e8f0; padding:32px;
      @media(max-width:768px){padding:16px;}
    }

    .page-header {
      margin-bottom:24px;
      h1 { font-family:'Syne',sans-serif; font-size:26px; font-weight:700; color:#f1f5f9; margin-bottom:4px; }
      p  { color:#475569; font-size:14px; }
    }

    .back-btn {
      background:none; border:none; color:#6366f1; cursor:pointer; font-size:13px;
      font-family:'DM Sans',sans-serif; margin-bottom:8px; display:block; padding:0;
      &:hover{text-decoration:underline;}
    }

    .filters-bar {
      display:flex; gap:10px; flex-wrap:wrap; margin-bottom:24px;
    }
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

    .log-feed { display:flex; flex-direction:column; gap:0; }

    .feed-item {
      display:flex; gap:16px; padding:16px 0;
      border-bottom:1px solid #111827;
      &:last-child{border-bottom:none;}
      &.sev-critical{background:rgba(220,38,38,0.02);}
      &.sev-warning {background:rgba(245,158,11,0.02);}
    }

    .feed-dot {
      width:10px; height:10px; border-radius:50%; margin-top:5px; flex-shrink:0;
      &.info     { background:#60a5fa; }
      &.warning  { background:#f59e0b; box-shadow:0 0 6px rgba(245,158,11,0.4); }
      &.error    { background:#f87171; }
      &.critical { background:#dc2626; box-shadow:0 0 8px rgba(220,38,38,0.5); animation:pulse 1.5s infinite; }
    }
    @keyframes pulse{0%,100%{opacity:1;}50%{opacity:0.4;}}

    .feed-content { flex:1; }

    .feed-top {
      display:flex; align-items:center; gap:10px; margin-bottom:6px;
      .feed-action { font-size:14px; font-weight:600; color:#cbd5e1; text-transform:capitalize; }
    }

    .feed-result {
      font-size:12px; font-weight:700; padding:2px 8px; border-radius:100px;
      &.ok  { background:rgba(74,222,128,0.1); color:#4ade80; }
      &.fail{ background:rgba(248,113,113,0.1); color:#f87171; }
    }

    .feed-meta {
      display:flex; gap:12px; align-items:center; font-size:12px; color:#475569;
    }

    .sev-tag {
      font-size:10px; font-weight:600; padding:2px 7px; border-radius:100px;
      text-transform:uppercase; letter-spacing:0.3px;
      &.info    { background:rgba(96,165,250,0.1); color:#60a5fa; }
      &.warning { background:rgba(245,158,11,0.1); color:#fbbf24; }
      &.error   { background:rgba(248,113,113,0.1); color:#f87171; }
      &.critical{ background:rgba(220,38,38,0.1); color:#fc8181; }
    }

    .feed-error { color:#f87171; font-size:12px; margin-top:4px; }

    .empty-state { text-align:center; color:#334155; padding:48px 0; font-size:14px; }

    .pagination {
      display:flex; align-items:center; gap:14px; justify-content:center; margin-top:24px;
      button {
        background:#111827; border:1px solid #1e293b; color:#64748b;
        padding:8px 16px; border-radius:8px; font-size:13px;
        font-family:'DM Sans',sans-serif; cursor:pointer;
        &:hover:not(:disabled){border-color:#334155;color:#94a3b8;}
        &:disabled{opacity:0.3;cursor:not-allowed;}
      }
      span{color:#475569;font-size:14px;}
    }
  `],
})
export class MyActivityComponent implements OnInit {
  logs: AuditLog[] = [];
  loading = false;
  total = 0;
  page = 1;
  limit = 20;
  search = '';
  filterSuccess: boolean | undefined = undefined;
  searchTimer: any;

  constructor(
    private auth: AuthService,
    private auditSvc: AuditLogService,
    public router: Router,
  ) {}

  ngOnInit() { this.loadLogs(); }

  loadLogs() {
    this.loading = true;
    this.auditSvc.getMyLogs({ page: this.page, limit: this.limit, search: this.search, success: this.filterSuccess }).subscribe({
      next: (res) => { this.logs = res.data; this.total = res.total; this.loading = false; },
      error: () => { this.loading = false; },
    });
  }

  onSearch() {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => { this.page = 1; this.loadLogs(); }, 400);
  }

  goPage(p: number) { this.page = p; this.loadLogs(); }
  get totalPages() { return Math.ceil(this.total / this.limit); }

  formatAction(s: string): string {
    return s ? s.replace(/_/g, ' ') : '';
  }
}
