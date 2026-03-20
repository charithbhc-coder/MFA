import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
})
export class LoginComponent {
  email = '';
  password = '';
  loading = false;
  error = '';
  showPassword = false;

  demoAccounts = [
    { label: 'Admin', email: 'admin@hrportal.com', password: 'Admin@1234', role: 'admin' },
    { label: 'HR Manager', email: 'hrmanager@hrportal.com', password: 'HrMgr@1234', role: 'hr_manager' },
    { label: 'Employee', email: 'employee@hrportal.com', password: 'Emp@12345', role: 'employee' },
  ];

  constructor(private auth: AuthService, private router: Router) {
    if (this.auth.isLoggedIn) this.router.navigate(['/dashboard']);
  }

  fillDemo(account: any) {
    this.email = account.email;
    this.password = account.password;
    this.error = '';
  }

  onSubmit() {
    if (!this.email || !this.password) { this.error = 'Please enter your credentials.'; return; }
    this.loading = true;
    this.error = '';

    this.auth.login(this.email, this.password).subscribe({
      next: (res) => {
        console.log('Login response:', res);
        this.loading = false;
        if (res.requiresMfa) {
          if (res.setupRequired) {
            this.router.navigate(['/mfa-setup'], { queryParams: { forced: true } });
          } else {
            this.router.navigate(['/mfa-verify']);
          }
        } else {
          this.router.navigate(['/dashboard']);
        }
      },
      error: (err) => {
        this.loading = false;
        this.error = err?.error?.message || 'Login failed. Please check your credentials.';
      },
    });
  }
}
