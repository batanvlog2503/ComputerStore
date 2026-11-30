import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { UserRole, UserStatus } from '../enums/user.enum.js';

// POST /admin/add/users
export class AdminCreateUserDto {
  @IsNotEmpty({ message: 'Username is required' })
  @IsString()
  @MaxLength(50)
  username: string;

  @IsNotEmpty({ message: 'Email is required' })
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;

  @IsNotEmpty({ message: 'Password is required' })
  @IsString()
  password: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsEnum(UserRole, { message: 'Role is invalid' })
  role?: UserRole;

  @IsOptional()
  @IsEnum(UserStatus, { message: 'Status is invalid' })
  status?: UserStatus;
}
