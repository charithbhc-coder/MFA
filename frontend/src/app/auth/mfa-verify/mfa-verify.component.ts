import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-mfa-verify',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './mfa-verify.component.html',
  styleUrls: ['./mfa-verify.component.scss'],
})
export class MfaVerifyComponent implements OnInit {
  code = '';
  loading = false;
  error = '';
  digits = ['', '', '', '', '', ''];

  constructor(private auth: AuthService, private router: Router) {}

  ngOnInit() {
    if (this.auth.isLoggedIn) this.router.navigate(['/dashboard']);
  }

  onFocus(index: number) {
    this.digits[index] = '';
    this.code = this.digits.join('');
  }

  onDigitInput(event: any, index: number) {
    // This is a fallback but most work should happen in keydown
    const input = event.target as HTMLInputElement;
    const value = input.value.replace(/\D/g, '');
    if (value) {
      this.digits[index] = value.slice(-1);
      input.value = this.digits[index];
      if (index < 5) {
        (document.getElementById(`digit-${index + 1}`) as HTMLInputElement)?.focus();
      }
    }
    this.syncCode();
  }

  onDigitKeydown(event: KeyboardEvent, index: number) {
    if (event.key >= '0' && event.key <= '9') {
      this.digits[index] = event.key;
      this.syncCode();
      if (index < 5) {
        setTimeout(() => {
          (document.getElementById(`digit-${index + 1}`) as HTMLInputElement)?.focus();
        }, 0);
      }
      event.preventDefault(); // Prevents the browser from inserting the key again
    } else if (event.key === 'Backspace') {
      if (!this.digits[index] && index > 0) {
        const prev = document.getElementById(`digit-${index - 1}`) as HTMLInputElement;
        prev?.focus();
      }
      this.digits[index] = '';
      this.syncCode();
      event.preventDefault();
    } else if (event.key === 'ArrowLeft' && index > 0) {
      (document.getElementById(`digit-${index - 1}`) as HTMLInputElement)?.focus();
    } else if (event.key === 'ArrowRight' && index < 5) {
      (document.getElementById(`digit-${index + 1}`) as HTMLInputElement)?.focus();
    }
  }

  private syncCode() {
    this.code = this.digits.join('');
    if (this.code.length === 6) {
      setTimeout(() => this.onSubmit(), 100);
    }
  }

  onPaste(event: ClipboardEvent) {
    const pasted = event.clipboardData?.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted) {
      pasted.split('').forEach((ch, i) => { this.digits[i] = ch; });
      this.code = this.digits.join('');
      const lastInput = document.getElementById(`digit-5`) as HTMLInputElement;
      lastInput?.focus();
      if (this.code.length === 6) setTimeout(() => this.onSubmit(), 100);
    }
    event.preventDefault();
  }

  onSubmit() {
    if (this.code.length !== 6) { this.error = 'Enter all 6 digits.'; return; }
    this.loading = true;
    this.error = '';

    this.auth.verifyMfa(this.code).subscribe({
      next: () => { this.loading = false; this.router.navigate(['/dashboard']); },
      error: (err) => {
        this.loading = false;
        this.error = err?.error?.message || 'Invalid code. Try again.';
        this.digits = ['', '', '', '', '', ''];
        this.code = '';
        setTimeout(() => (document.getElementById('digit-0') as HTMLInputElement)?.focus(), 50);
      },
    });
  }

  goBack() { 
    this.auth.clearMfaSession();
    this.router.navigate(['/login']); 
  }
}
