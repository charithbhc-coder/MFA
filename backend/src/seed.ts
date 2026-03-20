import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User, UserRole } from './users/entities/user.entity';
import { AuditLog } from './audit/entities/audit-log.entity';
import * as dotenv from 'dotenv';
dotenv.config();

const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  username: process.env.DB_USERNAME || 'hr_user',
  password: process.env.DB_PASSWORD || 'hr_password',
  database: process.env.DB_NAME || 'hr_system',
  entities: [User, AuditLog],
  synchronize: true,
});

async function seed() {
  await AppDataSource.initialize();
  console.log('📦 Connected to database');

  const userRepo = AppDataSource.getRepository(User);
  const auditRepo = AppDataSource.getRepository(AuditLog);

  // Clear existing logs for a fresh start (optional, but requested for "real" logs)
  await auditRepo.query('TRUNCATE audit_logs CASCADE');
  console.log('🗑️  Cleared existing audit logs');

  const users = [
    {
      email: 'admin@hrportal.com',
      password: 'Admin@1234',
      firstName: 'Alex',
      lastName: 'Mitchell',
      role: UserRole.ADMIN,
      department: 'IT Administration',
      position: 'System Administrator',
      phone: '+94 77 100 0001',
    },
    {
      email: 'hrmanager@hrportal.com',
      password: 'HrMgr@1234',
      firstName: 'Priya',
      lastName: 'Fernando',
      role: UserRole.HR_MANAGER,
      department: 'Human Resources',
      position: 'HR Manager',
      phone: '+94 77 100 0002',
    },
    {
      email: 'employee@hrportal.com',
      password: 'Emp@12345',
      firstName: 'Kasun',
      lastName: 'Perera',
      role: UserRole.EMPLOYEE,
      department: 'Engineering',
      position: 'Software Engineer',
      phone: '+94 77 100 0003',
    },
    {
      email: 'jane@hrportal.com',
      password: 'Jane@12345',
      firstName: 'Jane',
      lastName: 'Smith',
      role: UserRole.EMPLOYEE,
      department: 'Marketing',
      position: 'Marketing Analyst',
      phone: '+94 77 100 0004',
    },
    {
      email: 'hr2@hrportal.com',
      password: 'HrTwo@1234',
      firstName: 'Nimal',
      lastName: 'Silva',
      role: UserRole.HR_MANAGER,
      department: 'Human Resources',
      position: 'HR Business Partner',
      phone: '+94 77 100 0005',
    },
  ];

  for (const userData of users) {
    const exists = await userRepo.findOne({ where: { email: userData.email } });
    if (!exists) {
      const hashed = await bcrypt.hash(userData.password, 12);
      await userRepo.save(userRepo.create({ ...userData, password: hashed }));
      console.log(`✅ Created user: ${userData.email} [${userData.role}]`);
    } else {
      console.log(`⏩ Skipped (exists): ${userData.email}`);
    }
  }

  await AppDataSource.destroy();
  console.log('\n🎉 Seed complete!\n');
  console.log('Demo Credentials:');
  console.log('─────────────────────────────────────────');
  console.log('👑 Admin:       admin@hrportal.com     / Admin@1234');
  console.log('👥 HR Manager:  hrmanager@hrportal.com / HrMgr@1234');
  console.log('🧑 Employee:    employee@hrportal.com  / Emp@12345');
  console.log('─────────────────────────────────────────');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
