import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, FindOptionsWhere, ILike } from 'typeorm';
import { AuditLog, AuditAction, AuditSeverity } from './entities/audit-log.entity';
import { User } from '../users/entities/user.entity';
import { Request } from 'express';

export interface CreateAuditLogDto {
  userId?: string;
  userEmail?: string;
  userRole?: string;
  action: AuditAction;
  severity?: AuditSeverity;
  resource?: string;
  resourceId?: string;
  details?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  success?: boolean;
  errorMessage?: string;
  sessionId?: string;
}

export interface AuditQueryDto {
  userId?: string;
  action?: AuditAction;
  severity?: AuditSeverity;
  success?: boolean;
  startDate?: string;
  endDate?: string;
  search?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog)
    private auditRepository: Repository<AuditLog>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  async log(dto: CreateAuditLogDto): Promise<AuditLog> {
    const log = this.auditRepository.create({
      ...dto,
      severity: dto.severity || AuditSeverity.INFO,
      success: dto.success !== undefined ? dto.success : true,
    });
    return this.auditRepository.save(log);
  }

  async logFromRequest(
    req: Request,
    dto: Omit<CreateAuditLogDto, 'ipAddress' | 'userAgent'>,
  ): Promise<AuditLog> {
    const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0] || req.ip;
    const userAgent = req.headers['user-agent'] || '';
    return this.log({ ...dto, ipAddress: ip, userAgent });
  }

  async findAll(query: AuditQueryDto): Promise<{ data: AuditLog[]; total: number; page: number; limit: number }> {
    const page = query.page || 1;
    const limit = Math.min(query.limit || 20, 100);
    const skip = (page - 1) * limit;

    const qb = this.auditRepository
      .createQueryBuilder('log')
      .leftJoinAndSelect('log.user', 'user')
      .orderBy('log.createdAt', 'DESC')
      .skip(skip)
      .take(limit);

    if (query.userId) {
      qb.andWhere('log.userId = :userId', { userId: query.userId });
    }
    if (query.action) {
      qb.andWhere('log.action = :action', { action: query.action });
    }
    if (query.severity) {
      qb.andWhere('log.severity = :severity', { severity: query.severity });
    }
    if (query.success !== undefined) {
      qb.andWhere('log.success = :success', { success: query.success });
    }
    if (query.startDate) {
      qb.andWhere('log.createdAt >= :start', { start: new Date(query.startDate) });
    }
    if (query.endDate) {
      qb.andWhere('log.createdAt <= :end', { end: new Date(query.endDate) });
    }
    if (query.search) {
      qb.andWhere(
        '(log.userEmail ILIKE :search OR log.action ILIKE :search OR log.resource ILIKE :search)',
        { search: `%${query.search}%` },
      );
    }

    const [data, total] = await qb.getManyAndCount();
    return { data, total, page, limit };
  }

  async getStats(): Promise<any> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      totalLogs,
      todayLogs,
      failedLogins,
      mfaEvents,
      criticalEvents,
      employeesCount,
      mfaEnabledCount,
      activeUsersCount,
    ] = await Promise.all([
      this.auditRepository.count(),
      this.auditRepository.count({ where: { createdAt: Between(today, new Date()) } }),
      this.auditRepository.count({ where: { action: AuditAction.LOGIN_FAILED } }),
      this.auditRepository.count({ where: { action: AuditAction.MFA_ENABLED } }),
      this.auditRepository.count({ where: { severity: AuditSeverity.CRITICAL } }),
      this.userRepository.count({ where: { isActive: true } }),
      this.userRepository.count({ where: { mfaEnabled: true } }),
      this.auditRepository
        .createQueryBuilder('log')
        .select('COUNT(DISTINCT log.userId)', 'count')
        .where('log.createdAt >= :today', { today })
        .andWhere('log.action = :action', { action: AuditAction.LOGIN_SUCCESS })
        .getRawOne()
        .then(r => parseInt(r.count || '0')),
    ]);

    // Actions breakdown
    const actionsBreakdown = await this.auditRepository
      .createQueryBuilder('log')
      .select('log.action', 'action')
      .addSelect('COUNT(*)', 'count')
      .groupBy('log.action')
      .orderBy('count', 'DESC')
      .limit(10)
      .getRawMany();

    // Recent failed events
    const recentFailures = await this.auditRepository.find({
      where: { success: false },
      order: { createdAt: 'DESC' },
      take: 5,
    });

    return {
      totalLogs,
      todayLogs,
      failedLogins,
      mfaEvents,
      criticalEvents,
      employeesCount,
      mfaEnabledCount,
      activeUsersCount,
      actionsBreakdown,
      recentFailures,
    };
  }

  extractIpFromRequest(req: Request): string {
    return (req.headers['x-forwarded-for'] as string)?.split(',')[0] || req.ip || 'unknown';
  }

  extractUserAgentFromRequest(req: Request): string {
    return req.headers['user-agent'] || 'unknown';
  }
}
