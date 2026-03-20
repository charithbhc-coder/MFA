export enum UserRole {
  ADMIN = 'admin',
  HR_MANAGER = 'hr_manager',
  EMPLOYEE = 'employee',
}

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  department?: string;
  position?: string;
  phone?: string;
  mfaEnabled: boolean;
  isActive: boolean;
  lastLoginAt?: string;
  lastLoginIp?: string;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginResponse {
  requiresMfa: boolean;
  setupRequired?: boolean;
  tempToken?: string;
  tokens?: AuthTokens;
  user?: User;
}

export interface MfaSetupResponse {
  secret: string;
  qrCode: string;
  manualKey: string;
}

export enum AuditAction {
  LOGIN_SUCCESS = 'LOGIN_SUCCESS',
  LOGIN_FAILED = 'LOGIN_FAILED',
  LOGOUT = 'LOGOUT',
  MFA_SETUP_INITIATED = 'MFA_SETUP_INITIATED',
  MFA_ENABLED = 'MFA_ENABLED',
  MFA_DISABLED = 'MFA_DISABLED',
  MFA_VERIFIED = 'MFA_VERIFIED',
  MFA_FAILED = 'MFA_FAILED',
  PASSWORD_CHANGED = 'PASSWORD_CHANGED',
  ACCOUNT_LOCKED = 'ACCOUNT_LOCKED',
  USER_CREATED = 'USER_CREATED',
  USER_UPDATED = 'USER_UPDATED',
  PAYSLIP_VIEWED = 'PAYSLIP_VIEWED',
  LEAVE_REQUESTED = 'LEAVE_REQUESTED',
  LEAVE_APPROVED = 'LEAVE_APPROVED',
  EMPLOYEE_RECORD_VIEWED = 'EMPLOYEE_RECORD_VIEWED',
  EMPLOYEE_RECORD_UPDATED = 'EMPLOYEE_RECORD_UPDATED',
  AUDIT_LOGS_VIEWED = 'AUDIT_LOGS_VIEWED',
}

export enum AuditSeverity {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  CRITICAL = 'critical',
}

export interface AuditLog {
  id: string;
  userId?: string;
  userEmail?: string;
  userRole?: string;
  action: AuditAction;
  severity: AuditSeverity;
  resource?: string;
  resourceId?: string;
  details?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  success: boolean;
  errorMessage?: string;
  createdAt: string;
}

export interface AuditLogsResponse {
  data: AuditLog[];
  total: number;
  page: number;
  limit: number;
}

export interface AuditStats {
  totalLogs: number;
  todayLogs: number;
  failedLogins: number;
  mfaEvents: number;
  criticalEvents: number;
  employeesCount: number;
  mfaEnabledCount: number;
  activeUsersCount: number;
  actionsBreakdown: { action: string; count: string }[];
  recentFailures: AuditLog[];
}
