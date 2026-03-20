import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User, UserRole } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
  ) {}

  async findAll(): Promise<User[]> {
    return this.usersRepository.find({
      select: ['id', 'email', 'firstName', 'lastName', 'role', 'department', 
                'position', 'phone', 'mfaEnabled', 'isActive', 'lastLoginAt', 
                'lastLoginIp', 'createdAt'],
    });
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { email } });
  }

  async findByEmailWithSecret(email: string): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.totpSecret')
      .where('user.email = :email', { email })
      .getOne();
  }

  async findById(id: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  async findByIdWithSecret(id: string): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.totpSecret')
      .where('user.id = :id', { id })
      .getOne();
  }

  async create(data: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    role?: UserRole;
    department?: string;
    position?: string;
    phone?: string;
  }): Promise<User> {
    const existing = await this.findByEmail(data.email);
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const hashedPassword = await bcrypt.hash(data.password, 12);
    const user = this.usersRepository.create({
      ...data,
      password: hashedPassword,
    });

    return this.usersRepository.save(user);
  }

  async updateRefreshToken(userId: string, refreshToken: string | null): Promise<void> {
    const hashed = refreshToken ? await bcrypt.hash(refreshToken, 10) : null;
    await this.usersRepository.update(userId, { refreshToken: hashed });
  }

  async updateLastLogin(userId: string, ip: string): Promise<void> {
    await this.usersRepository.update(userId, {
      lastLoginAt: new Date(),
      lastLoginIp: ip,
      failedLoginAttempts: 0,
      lockedUntil: null,
    });
  }

  async incrementFailedAttempts(userId: string): Promise<User> {
    const user = await this.findById(userId);
    user.failedLoginAttempts += 1;

    if (user.failedLoginAttempts >= 5) {
      const lockUntil = new Date();
      lockUntil.setMinutes(lockUntil.getMinutes() + 15);
      user.lockedUntil = lockUntil;
    }

    return this.usersRepository.save(user);
  }

  async enableMFA(userId: string, secret: string): Promise<void> {
    await this.usersRepository.update(userId, {
      totpSecret: secret,
      totpVerified: false,
      mfaEnabled: false,
    });
  }

  async confirmMFA(userId: string): Promise<void> {
    await this.usersRepository.update(userId, {
      mfaEnabled: true,
      totpVerified: true,
    });
  }

  async disableMFA(userId: string): Promise<void> {
    await this.usersRepository.update(userId, {
      mfaEnabled: false,
      totpVerified: false,
      totpSecret: null,
    });
  }

  async updatePassword(userId: string, newPassword: string): Promise<void> {
    const hashed = await bcrypt.hash(newPassword, 12);
    await this.usersRepository.update(userId, { password: hashed });
  }

  async update(userId: string, data: Partial<User>): Promise<User> {
    await this.usersRepository.update(userId, data);
    return this.findById(userId);
  }

  async validatePassword(plainText: string, hashed: string): Promise<boolean> {
    return bcrypt.compare(plainText, hashed);
  }

  async validateRefreshToken(userId: string, token: string): Promise<boolean> {
    const user = await this.findById(userId);
    if (!user?.refreshToken) return false;
    return bcrypt.compare(token, user.refreshToken);
  }

  async getSafeUser(user: User): Promise<Partial<User>> {
    const { password, totpSecret, refreshToken, ...safe } = user as any;
    return safe;
  }
}
