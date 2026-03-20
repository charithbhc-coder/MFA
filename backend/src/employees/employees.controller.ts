import {
  Controller,
  Get,
  Put,
  Body,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '../audit/entities/audit-log.entity';

@Controller('employees')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EmployeesController {
  constructor(
    private readonly usersService: UsersService,
    private readonly auditService: AuditService,
  ) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.HR_MANAGER)
  async getAllEmployees(@Request() req) {
    await this.auditService.logFromRequest(req, {
      userId: req.user.id,
      userEmail: req.user.email,
      userRole: req.user.role,
      action: AuditAction.EMPLOYEE_RECORD_VIEWED,
      resource: 'employees',
      details: { scope: 'all' },
    });
    return this.usersService.findAll();
  }

  @Get('me')
  async getMyProfile(@Request() req) {
    const user = await this.usersService.findById(req.user.id);
    return this.usersService.getSafeUser(user);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.HR_MANAGER)
  async getEmployee(@Param('id') id: string, @Request() req) {
    await this.auditService.logFromRequest(req, {
      userId: req.user.id,
      userEmail: req.user.email,
      userRole: req.user.role,
      action: AuditAction.EMPLOYEE_RECORD_VIEWED,
      resource: 'employee',
      resourceId: id,
    });
    const user = await this.usersService.findById(id);
    return this.usersService.getSafeUser(user);
  }

  @Put(':id')
  @Roles(UserRole.ADMIN, UserRole.HR_MANAGER)
  async updateEmployee(@Param('id') id: string, @Body() body: any, @Request() req) {
    await this.auditService.logFromRequest(req, {
      userId: req.user.id,
      userEmail: req.user.email,
      userRole: req.user.role,
      action: AuditAction.EMPLOYEE_RECORD_UPDATED,
      resource: 'employee',
      resourceId: id,
      details: { updatedFields: Object.keys(body) },
    });
    const { password, totpSecret, ...safeBody } = body;
    const updated = await this.usersService.update(id, safeBody);
    return this.usersService.getSafeUser(updated);
  }

  @Get(':id/payslips')
  async getPayslips(@Param('id') id: string, @Request() req) {
    if (req.user.role === UserRole.EMPLOYEE && req.user.id !== id) {
      throw new Error('Access denied');
    }
    await this.auditService.logFromRequest(req, {
      userId: req.user.id,
      userEmail: req.user.email,
      userRole: req.user.role,
      action: AuditAction.PAYSLIP_VIEWED,
      resource: 'payslips',
      resourceId: id,
    });
    // Mock payslip data
    return this.getMockPayslips(id);
  }

  @Get(':id/leaves')
  async getLeaves(@Param('id') id: string, @Request() req) {
    if (req.user.role === UserRole.EMPLOYEE && req.user.id !== id) {
      throw new Error('Access denied');
    }
    return this.getMockLeaves(id);
  }

  private getMockPayslips(userId: string) {
    const months = ['March 2025', 'February 2025', 'January 2025', 'December 2024'];
    return months.map((month, i) => ({
      id: `ps-${userId}-${i}`,
      month,
      grossSalary: 85000 + Math.floor(Math.random() * 5000),
      netSalary: 72000 + Math.floor(Math.random() * 3000),
      tax: 9500,
      epf: 3400,
      status: 'paid',
      paidOn: new Date(Date.now() - i * 30 * 24 * 60 * 60 * 1000).toISOString(),
    }));
  }

  private getMockLeaves(userId: string) {
    return {
      balance: { annual: 12, sick: 7, casual: 3 },
      taken: { annual: 4, sick: 1, casual: 1 },
      history: [
        { id: 1, type: 'Annual', from: '2025-02-10', to: '2025-02-12', days: 3, status: 'approved' },
        { id: 2, type: 'Sick', from: '2025-01-15', to: '2025-01-15', days: 1, status: 'approved' },
        { id: 3, type: 'Casual', from: '2024-12-26', to: '2024-12-26', days: 1, status: 'approved' },
      ],
    };
  }
}
