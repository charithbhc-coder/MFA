import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { AuditModule } from './audit/audit.module';
import { EmployeesModule } from './employees/employees.module';
import { User } from './users/entities/user.entity';
import { AuditLog } from './audit/entities/audit-log.entity';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get('DB_HOST', 'localhost'),
        port: parseInt(config.get('DB_PORT', '5432')),
        username: config.get('DB_USERNAME', 'hr_user'),
        password: config.get('DB_PASSWORD', 'hr_password'),
        database: config.get('DB_NAME', 'hr_system'),
        entities: [User, AuditLog],
        synchronize: true, // Use migrations in production
        logging: false,
      }),
    }),
    AuthModule,
    UsersModule,
    AuditModule,
    EmployeesModule,
  ],
})
export class AppModule {}
