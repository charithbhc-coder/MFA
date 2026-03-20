import { Module } from '@nestjs/common';
import { EmployeesController } from './employees.controller';
import { UsersModule } from '../users/users.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [UsersModule, AuditModule],
  controllers: [EmployeesController],
})
export class EmployeesModule {}
