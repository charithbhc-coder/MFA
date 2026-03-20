import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap, throwError } from 'rxjs';
import { Router } from '@angular/router';
import { User, AuthTokens, LoginResponse, MfaSetupResponse } from '../models/models';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private apiUrl = `${environment.apiUrl}/auth`;

  private currentUserSubject = new BehaviorSubject<User | null>(this.getStoredUser());
  public currentUser$ = this.currentUserSubject.asObservable();

  private tempMfaToken: string | null = null;

  constructor(private http: HttpClient, private router: Router) {}

  clearMfaSession(): void {
    this.tempMfaToken = null;
  }

  get currentUser(): User | null {
    return this.currentUserSubject.value;
  }

  get isLoggedIn(): boolean {
    return !!this.getAccessToken() && !!this.currentUser;
  }

  get hasMfaSession(): boolean {
    return !!this.tempMfaToken;
  }

  login(email: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, { email, password }).pipe(
      tap((res) => {
        if (!res.requiresMfa && res.tokens && res.user) {
          this.storeSession(res.tokens, res.user);
        } else if (res.requiresMfa && res.tempToken) {
          this.tempMfaToken = res.tempToken;
        }
      }),
    );
  }

  verifyMfa(token: string): Observable<any> {
    if (!this.tempMfaToken) {
      return throwError(() => new Error('No MFA session found'));
    }
    return this.http
      .post<any>(`${this.apiUrl}/mfa/verify`, { token, tempToken: this.tempMfaToken })
      .pipe(
        tap((res) => {
          if (res.tokens && res.user) {
            this.storeSession(res.tokens, res.user);
            this.tempMfaToken = null;
          }
        }),
      );
  }

  getMfaSetup(): Observable<MfaSetupResponse> {
    return this.http.get<MfaSetupResponse>(`${this.apiUrl}/mfa/setup`);
  }

  getMfaSetupLogin(): Observable<MfaSetupResponse> {
    return this.http.post<MfaSetupResponse>(`${this.apiUrl}/mfa/setup-login`, { tempToken: this.tempMfaToken });
  }

  confirmMfaSetupLogin(token: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/mfa/confirm-login`, { token, tempToken: this.tempMfaToken }).pipe(
      tap((res) => {
        if (res.tokens && res.user) {
          this.storeSession(res.tokens, res.user);
          this.tempMfaToken = null;
        }
      }),
    );
  }

  confirmMfaSetup(token: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/mfa/confirm`, { token }).pipe(
      tap(() => {
        const user = this.currentUser;
        if (user) {
          const updated = { ...user, mfaEnabled: true };
          this.currentUserSubject.next(updated);
          localStorage.setItem('hr_user', JSON.stringify(updated));
        }
      }),
    );
  }

  disableMfa(password: string, totpToken?: string): Observable<any> {
    return this.http.delete(`${this.apiUrl}/mfa/disable`, { body: { password, totpToken } }).pipe(
      tap(() => {
        const user = this.currentUser;
        if (user) {
          const updated = { ...user, mfaEnabled: false };
          this.currentUserSubject.next(updated);
          localStorage.setItem('hr_user', JSON.stringify(updated));
        }
      }),
    );
  }

  logout(): void {
    this.http.post(`${this.apiUrl}/logout`, {}).subscribe();
    this.clearSession();
    this.router.navigate(['/login']);
  }

  getProfile(): Observable<User> {
    return this.http.get<User>(`${this.apiUrl}/profile`);
  }

  refreshTokens(): Observable<AuthTokens> {
    const userId = this.currentUser?.id;
    const refreshToken = localStorage.getItem('hr_refresh_token');
    return this.http
      .post<AuthTokens>(`${this.apiUrl}/refresh`, { userId, refreshToken })
      .pipe(
        tap((tokens) => {
          localStorage.setItem('hr_access_token', tokens.accessToken);
          localStorage.setItem('hr_refresh_token', tokens.refreshToken);
        }),
      );
  }

  getAccessToken(): string | null {
    return localStorage.getItem('hr_access_token');
  }

  private storeSession(tokens: AuthTokens, user: User): void {
    localStorage.setItem('hr_access_token', tokens.accessToken);
    localStorage.setItem('hr_refresh_token', tokens.refreshToken);
    localStorage.setItem('hr_user', JSON.stringify(user));
    this.currentUserSubject.next(user);
  }

  private clearSession(): void {
    localStorage.removeItem('hr_access_token');
    localStorage.removeItem('hr_refresh_token');
    localStorage.removeItem('hr_user');
    this.currentUserSubject.next(null);
  }

  private getStoredUser(): User | null {
    try {
      const u = localStorage.getItem('hr_user');
      return u ? JSON.parse(u) : null;
    } catch {
      return null;
    }
  }
}
