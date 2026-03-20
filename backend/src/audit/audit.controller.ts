import {
  Controller,
  Get,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { AuditService, AuditQueryDto } from './audit.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';
import { AuditAction, AuditSeverity } from './entities/audit-log.entity';

@Controller('audit')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.HR_MANAGER)
  async getLogs(@Request() req, @Query() query: AuditQueryDto) {
    // Log this access
    await this.auditService.logFromRequest(req, {
      userId: req.user.id,
      userEmail: req.user.email,
      userRole: req.user.role,
      action: AuditAction.AUDIT_LOGS_VIEWED,
      resource: 'audit_logs',
      details: { filters: query },
    });

    return this.auditService.findAll(query);
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.HR_MANAGER)
  async getStats() {
    return this.auditService.getStats();
  }

  @Get('my-logs')
  async getMyLogs(@Request() req, @Query() query: AuditQueryDto) {
    // Employees can only see their own logs
    return this.auditService.findAll({ ...query, userId: req.user.id });
  }

  @Get('actions')
  getActions() {
    return Object.values(AuditAction);
  }

  @Get('severities')
  getSeverities() {
    return Object.values(AuditSeverity);
  }
}
