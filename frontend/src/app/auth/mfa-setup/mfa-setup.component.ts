import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { MfaSetupResponse } from '../../models/models';

type SetupStep = 'intro' | 'qr' | 'verify' | 'done';

@Component({
  selector: 'app-mfa-setup',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './mfa-setup.component.html',
  styleUrls: ['./mfa-setup.component.scss'],
})
export class MfaSetupComponent implements OnInit {
  step: SetupStep = 'intro';
  setup: MfaSetupResponse | null = null;
  verifyCode = '';
  loading = false;
  error = '';
  isForced = false;
  showManualKey = false;

  constructor(
    private auth: AuthService,
    private router: Router,
    private route: ActivatedRoute
  ) {}

  ngOnInit() {
    if (!this.auth.isLoggedIn && !this.auth.hasMfaSession) {
      this.router.navigate(['/login']);
      return;
    }
    this.route.queryParams.subscribe(params => {
      this.isForced = params['forced'] === 'true';
      if (this.isForced) {
        this.startSetup();
      }
    });
  }

  startSetup() {
    this.loading = true;
    this.error = '';
    const obs = this.isForced ? this.auth.getMfaSetupLogin() : this.auth.getMfaSetup();
    obs.subscribe({
      next: (res) => {
        this.setup = res;
        this.step = 'qr';
        this.loading = false;
      },
      error: (err) => {
        this.error = err?.error?.message || 'Failed to generate QR code.';
        this.loading = false;
      },
    });
  }

  confirmSetup() {
    if (this.verifyCode.length !== 6) { this.error = 'Enter the 6-digit code.'; return; }
    this.loading = true;
    this.error = '';
    const obs = this.isForced ? this.auth.confirmMfaSetupLogin(this.verifyCode) : this.auth.confirmMfaSetup(this.verifyCode);
    obs.subscribe({
      next: () => { this.step = 'done'; this.loading = false; },
      error: (err) => {
        this.error = err?.error?.message || 'Invalid code. Try again.';
        this.loading = false;
      },
    });
  }

  goToDashboard() { this.router.navigate(['/dashboard']); }
  cancel()       { this.router.navigate(['/dashboard']); }
}
