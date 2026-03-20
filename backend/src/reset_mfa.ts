import { DataSource } from 'typeorm';
import { User } from './users/entities/user.entity';
import * as dotenv from 'dotenv';
dotenv.config();

const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  username: process.env.DB_USERNAME || 'hr_user',
  password: process.env.DB_PASSWORD || 'hr_password',
  database: process.env.DB_NAME || 'hr_system',
  entities: [User],
});

async function reset() {
  await AppDataSource.initialize();
  console.log('📦 Connected to database');
  const userRepo = AppDataSource.getRepository(User);
  const result = await userRepo.createQueryBuilder()
    .update()
    .set({ mfaEnabled: false, totpVerified: false, totpSecret: null })
    .execute();
  console.log(`✅ Reset MFA status for ${result.affected} users`);
  
  const users = await userRepo.find();
  console.log('Current Users:');
  users.forEach(u => console.log(`- ${u.email}: mfaEnabled=${u.mfaEnabled}, totpVerified=${u.totpVerified}`));
  
  await AppDataSource.destroy();
}

reset().catch(console.error);
