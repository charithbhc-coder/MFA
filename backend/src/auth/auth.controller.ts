import {
  Controller,
  Post,
  Get,
  Body,
  Request,
  UseGuards,
  HttpCode,
  HttpStatus,
  Delete,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import {
  LoginDto,
  VerifyTotpDto,
  SetupMfaDto,
  DisableMfaDto,
  RefreshTokenDto,
  ChangePasswordDto,
} from './dto/auth.dto';
import { UsersService } from '../users/users.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '../audit/entities/audit-log.entity';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
    private readonly auditService: AuditService,
  ) {}

  private getClientInfo(req: any) {
    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0] || req.ip || 'unknown';
    const userAgent = req.headers['user-agent'] || 'unknown';
    return { ip, userAgent };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto, @Request() req) {
    const { ip, userAgent } = this.getClientInfo(req);
    return this.authService.validateCredentials(dto.email, dto.password, ip, userAgent);
  }

  @Post('mfa/verify')
  @HttpCode(HttpStatus.OK)
  async verifyMfa(@Body() dto: VerifyTotpDto, @Request() req) {
    const { ip, userAgent } = this.getClientInfo(req);
    return this.authService.verifyMfaAndLogin(dto.tempToken, dto.token, ip, userAgent);
  }

  @Get('mfa/setup')
  @UseGuards(JwtAuthGuard)
  async setupMfa(@Request() req) {
    return this.authService.generateMfaSecret(req.user.id);
  }

  @Post('mfa/confirm')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async confirmMfa(@Body() dto: SetupMfaDto, @Request() req) {
    const { ip, userAgent } = this.getClientInfo(req);
    await this.authService.confirmMfaSetup(req.user.id, dto.token, ip, userAgent);
    return { message: 'MFA enabled successfully. Your account is now more secure.' };
  }

  @Post('mfa/setup-login')
  @HttpCode(HttpStatus.OK)
  async setupMfaLogin(@Body('tempToken') tempToken: string) {
    return this.authService.generateMfaSecretForSetup(tempToken);
  }

  @Post('mfa/confirm-login')
  @HttpCode(HttpStatus.OK)
  async confirmMfaLogin(@Body() dto: SetupMfaDto & { tempToken: string }, @Request() req) {
    const { ip, userAgent } = this.getClientInfo(req);
    return this.authService.confirmMfaSetupDuringLogin(dto.tempToken, dto.token, ip, userAgent);
  }

  @Delete('mfa/disable')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async disableMfa(@Body() dto: DisableMfaDto, @Request() req) {
    const { ip, userAgent } = this.getClientInfo(req);
    await this.authService.disableMfa(req.user.id, dto.password, dto.totpToken, ip, userAgent);
    return { message: 'MFA disabled successfully.' };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Body() dto: RefreshTokenDto & { userId: string }, @Request() req) {
    const { ip, userAgent } = this.getClientInfo(req);
    return this.authService.refreshTokens(dto.userId, dto.refreshToken, ip, userAgent);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async logout(@Request() req) {
    const { ip, userAgent } = this.getClientInfo(req);
    await this.authService.logout(req.user.id, ip, userAgent);
    return { message: 'Logged out successfully' };
  }

  @Get('profile')
  @UseGuards(JwtAuthGuard)
  async getProfile(@Request() req) {
    return this.authService.getProfile(req.user.id);
  }

  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async changePassword(@Body() dto: ChangePasswordDto, @Request() req) {
    const { ip, userAgent } = this.getClientInfo(req);
    const user = await this.usersService.findByEmailWithSecret(req.user.email);
    const valid = await this.usersService.validatePassword(dto.currentPassword, user.password);
    if (!valid) throw new Error('Current password is incorrect');
    await this.usersService.updatePassword(req.user.id, dto.newPassword);
    await this.auditService.log({
      userId: req.user.id,
      userEmail: req.user.email,
      userRole: req.user.role,
      action: AuditAction.PASSWORD_CHANGED,
      ipAddress: ip,
      userAgent,
    });
    return { message: 'Password changed successfully' };
  }
}
