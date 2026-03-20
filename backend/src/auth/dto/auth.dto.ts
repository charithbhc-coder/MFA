import { IsEmail, IsString, MinLength, IsOptional, Length, IsBoolean } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;
}

export class VerifyTotpDto {
  @IsString()
  @Length(6, 6)
  token: string;

  @IsString()
  tempToken: string;
}

export class SetupMfaDto {
  @IsString()
  @Length(6, 6)
  token: string;
}

export class DisableMfaDto {
  @IsString()
  @MinLength(8)
  password: string;

  @IsOptional()
  @IsString()
  @Length(6, 6)
  totpToken?: string;
}

export class RefreshTokenDto {
  @IsString()
  refreshToken: string;
}

export class ChangePasswordDto {
  @IsString()
  currentPassword: string;

  @IsString()
  @MinLength(8)
  newPassword: string;
}
