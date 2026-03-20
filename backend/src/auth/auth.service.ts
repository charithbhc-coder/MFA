import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { authenticator } from 'otplib';
import * as QRCode from 'qrcode';
import { UsersService } from '../users/users.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction, AuditSeverity } from '../audit/entities/audit-log.entity';
import { User } from '../users/entities/user.entity';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private auditService: AuditService,
  ) {
    // Configure TOTP - 30 second window, allow 1 step drift
    authenticator.options = {
      window: 1,
      step: 30,
    };
  }

  // ─── Step 1: Validate credentials ───────────────────────────────────────────
  async validateCredentials(
    email: string,
    password: string,
    ip: string,
    userAgent: string,
  ): Promise<{ requiresMfa: boolean; setupRequired?: boolean; tempToken?: string; tokens?: any; user?: any }> {
    const user = await this.usersService.findByEmailWithSecret(email);

    if (!user) {
      await this.auditService.log({
        userEmail: email,
        action: AuditAction.LOGIN_FAILED,
        severity: AuditSeverity.WARNING,
        success: false,
        errorMessage: 'User not found',
        ipAddress: ip,
        userAgent,
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isActive) {
      throw new ForbiddenException('Account is deactivated');
    }

    if (user.isLocked) {
      const remaining = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      await this.auditService.log({
        userId: user.id,
        userEmail: email,
        userRole: user.role,
        action: AuditAction.LOGIN_FAILED,
        severity: AuditSeverity.WARNING,
        success: false,
        errorMessage: `Account locked for ${remaining} more minute(s)`,
        ipAddress: ip,
        userAgent,
      });
      throw new ForbiddenException(`Account locked. Try again in ${remaining} minute(s)`);
    }

    const valid = await this.usersService.validatePassword(password, user.password);
    if (!valid) {
      const updated = await this.usersService.incrementFailedAttempts(user.id);
      await this.auditService.log({
        userId: user.id,
        userEmail: email,
        userRole: user.role,
        action: AuditAction.LOGIN_FAILED,
        severity: updated.isLocked ? AuditSeverity.CRITICAL : AuditSeverity.WARNING,
        success: false,
        errorMessage: updated.isLocked ? 'Account locked after 5 failed attempts' : 'Invalid password',
        ipAddress: ip,
        userAgent,
        details: { failedAttempts: updated.failedLoginAttempts },
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    // MFA ENFORCEMENT: If MFA is not enabled or not verified, force setup
    if (!user.mfaEnabled || !user.totpVerified) {
      const tempToken = this.jwtService.sign(
        { sub: user.id, email: user.email, mfaSetupPending: true },
        { expiresIn: '10m', secret: this.configService.get('JWT_SECRET') + '_mfa' },
      );

      await this.auditService.log({
        userId: user.id,
        userEmail: email,
        userRole: user.role,
        action: AuditAction.LOGIN_SUCCESS,
        severity: AuditSeverity.INFO,
        details: { step: 'credentials_ok_mfa_setup_required' },
        ipAddress: ip,
        userAgent,
      });

      const result = { requiresMfa: true, tempToken, setupRequired: true };
      console.log(`[AuthService] Login successful (MFA Setup Required) for ${email}:`, result);
      return result;
    }

    // Existing MFA - issue a temp token for the verification step
    const tempToken = this.jwtService.sign(
      { sub: user.id, email: user.email, mfaPending: true },
      { expiresIn: '5m', secret: this.configService.get('JWT_SECRET') + '_mfa' },
    );

    await this.auditService.log({
      userId: user.id,
      userEmail: email,
      userRole: user.role,
      action: AuditAction.LOGIN_SUCCESS,
      severity: AuditSeverity.INFO,
      details: { step: 'credentials_ok_mfa_required' },
      ipAddress: ip,
      userAgent,
    });

    const result = { requiresMfa: true, tempToken, setupRequired: false };
    console.log(`[AuthService] Login successful (MFA Required) for ${email}:`, result);
    return result;
  }

  // ─── Step 2: Verify TOTP code ────────────────────────────────────────────────
  async verifyMfaAndLogin(
    tempToken: string,
    totpCode: string,
    ip: string,
    userAgent: string,
  ): Promise<any> {
    let payload: any;
    try {
      payload = this.jwtService.verify(tempToken, {
        secret: this.configService.get('JWT_SECRET') + '_mfa',
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired MFA session. Please login again.');
    }

    if (!payload.mfaPending) {
      throw new UnauthorizedException('Invalid MFA token');
    }

    const user = await this.usersService.findByIdWithSecret(payload.sub);
    if (!user || !user.totpSecret) {
      throw new UnauthorizedException('MFA not configured');
    }

    const isValid = authenticator.check(totpCode, user.totpSecret);
    if (!isValid) {
      await this.auditService.log({
        userId: user.id,
        userEmail: user.email,
        userRole: user.role,
        action: AuditAction.MFA_FAILED,
        severity: AuditSeverity.WARNING,
        success: false,
        errorMessage: 'Invalid TOTP code',
        ipAddress: ip,
        userAgent,
      });
      throw new UnauthorizedException('Invalid authenticator code');
    }

    const tokens = await this.generateTokens(user);
    await this.usersService.updateLastLogin(user.id, ip);
    await this.usersService.updateRefreshToken(user.id, tokens.refreshToken);

    await this.auditService.log({
      userId: user.id,
      userEmail: user.email,
      userRole: user.role,
      action: AuditAction.MFA_VERIFIED,
      severity: AuditSeverity.INFO,
      details: { method: 'totp' },
      ipAddress: ip,
      userAgent,
    });

    const safeUser = await this.usersService.getSafeUser(user);
    return { tokens, user: safeUser };
  }

  // ─── Step 3: Mandatory Setup Flow during Login ──────────────────────────────
  async generateMfaSecretForSetup(tempToken: string) {
    const payload = this.verifyMfaTempToken(tempToken);
    if (!payload.mfaSetupPending) throw new UnauthorizedException('Invalid setup session');
    return this.generateMfaSecret(payload.sub);
  }

  async confirmMfaSetupDuringLogin(
    tempToken: string,
    totpCode: string,
    ip: string,
    userAgent: string,
  ): Promise<any> {
    const payload = this.verifyMfaTempToken(tempToken);
    if (!payload.mfaSetupPending) throw new UnauthorizedException('Invalid setup session');

    const userId = payload.sub;
    await this.confirmMfaSetup(userId, totpCode, ip, userAgent);

    // After success setup, log them in immediately
    const user = await this.usersService.findById(userId);
    const tokens = await this.generateTokens(user);
    await this.usersService.updateLastLogin(userId, ip);
    await this.usersService.updateRefreshToken(userId, tokens.refreshToken);

    const safeUser = await this.usersService.getSafeUser(user);
    return { tokens, user: safeUser };
  }

  private verifyMfaTempToken(token: string): any {
    try {
      return this.jwtService.verify(token, {
        secret: this.configService.get('JWT_SECRET') + '_mfa',
      });
    } catch {
      throw new UnauthorizedException('MFA session expired. Please login again.');
    }
  }

  // ─── Generate TOTP secret & QR code ─────────────────────────────────────────
  async generateMfaSecret(userId: string): Promise<{ secret: string; qrCode: string; manualKey: string }> {
    const user = await this.usersService.findById(userId);
    if (!user) throw new UnauthorizedException();

    const issuer = this.configService.get('TOTP_ISSUER', 'HRSystem');
    const secret = authenticator.generateSecret(20);
    const otpAuthUrl = authenticator.keyuri(user.email, issuer, secret);
    const qrCode = await QRCode.toDataURL(otpAuthUrl);

    // Store the secret temporarily (not yet confirmed)
    await this.usersService.enableMFA(userId, secret);

    await this.auditService.log({
      userId: user.id,
      userEmail: user.email,
      userRole: user.role,
      action: AuditAction.MFA_SETUP_INITIATED,
      severity: AuditSeverity.INFO,
      details: { method: 'totp' },
    });

    return { secret, qrCode, manualKey: secret };
  }

  // ─── Confirm/enable MFA after scanning ──────────────────────────────────────
  async confirmMfaSetup(userId: string, totpCode: string, ip: string, userAgent: string): Promise<void> {
    const user = await this.usersService.findByIdWithSecret(userId);
    if (!user?.totpSecret) {
      throw new BadRequestException('MFA setup not initiated. Generate a QR code first.');
    }

    const isValid = authenticator.check(totpCode, user.totpSecret);
    if (!isValid) {
      await this.auditService.log({
        userId: user.id,
        userEmail: user.email,
        userRole: user.role,
        action: AuditAction.MFA_FAILED,
        severity: AuditSeverity.WARNING,
        success: false,
        errorMessage: 'Invalid TOTP code during setup confirmation',
        ipAddress: ip,
        userAgent,
      });
      throw new BadRequestException('Invalid code. Please check your authenticator app.');
    }

    await this.usersService.confirmMFA(userId);

    await this.auditService.log({
      userId: user.id,
      userEmail: user.email,
      userRole: user.role,
      action: AuditAction.MFA_ENABLED,
      severity: AuditSeverity.INFO,
      details: { method: 'totp' },
      ipAddress: ip,
      userAgent,
    });
  }

  // ─── Disable MFA ─────────────────────────────────────────────────────────────
  async disableMfa(
    userId: string,
    password: string,
    totpCode: string | undefined,
    ip: string,
    userAgent: string,
  ): Promise<void> {
    const user = await this.usersService.findByIdWithSecret(userId);
    const validPwd = await this.usersService.validatePassword(password, user.password);
    if (!validPwd) throw new UnauthorizedException('Invalid password');

    if (user.mfaEnabled && user.totpSecret) {
      if (!totpCode) throw new BadRequestException('TOTP code required to disable MFA');
      const isValid = authenticator.check(totpCode, user.totpSecret);
      if (!isValid) throw new UnauthorizedException('Invalid TOTP code');
    }

    await this.usersService.disableMFA(userId);

    await this.auditService.log({
      userId: user.id,
      userEmail: user.email,
      userRole: user.role,
      action: AuditAction.MFA_DISABLED,
      severity: AuditSeverity.WARNING,
      ipAddress: ip,
      userAgent,
    });
  }

  // ─── Token management ─────────────────────────────────────────────────────────
  async generateTokens(user: User): Promise<{ accessToken: string; refreshToken: string }> {
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.configService.get('JWT_SECRET'),
        expiresIn: this.configService.get('JWT_EXPIRES_IN', '15m'),
      }),
      this.jwtService.signAsync(
        { sub: user.id },
        {
          secret: this.configService.get('JWT_REFRESH_SECRET'),
          expiresIn: this.configService.get('JWT_REFRESH_EXPIRES_IN', '7d'),
        },
      ),
    ]);

    return { accessToken, refreshToken };
  }

  async refreshTokens(userId: string, refreshToken: string, ip: string, userAgent: string) {
    const isValid = await this.usersService.validateRefreshToken(userId, refreshToken);
    if (!isValid) throw new UnauthorizedException('Invalid refresh token');

    const user = await this.usersService.findById(userId);
    if (!user || !user.isActive) throw new UnauthorizedException();

    const tokens = await this.generateTokens(user);
    await this.usersService.updateRefreshToken(userId, tokens.refreshToken);

    await this.auditService.log({
      userId,
      userEmail: user.email,
      userRole: user.role,
      action: AuditAction.TOKEN_REFRESHED,
      severity: AuditSeverity.INFO,
      ipAddress: ip,
      userAgent,
    });

    return tokens;
  }

  async logout(userId: string, ip: string, userAgent: string): Promise<void> {
    const user = await this.usersService.findById(userId);
    await this.usersService.updateRefreshToken(userId, null);
    await this.auditService.log({
      userId,
      userEmail: user?.email,
      userRole: user?.role,
      action: AuditAction.LOGOUT,
      severity: AuditSeverity.INFO,
      ipAddress: ip,
      userAgent,
    });
  }

  async getProfile(userId: string) {
    const user = await this.usersService.findById(userId);
    return this.usersService.getSafeUser(user);
  }
}
