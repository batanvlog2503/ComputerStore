import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

// POST /auth/register  { username, email, phone, password }
export class RegisterDto {
  @IsNotEmpty({ message: 'Missing required fields' })
  @IsString()
  @MaxLength(50, { message: 'Username tối đa 50 ký tự' })
  username: string;

  @IsNotEmpty({ message: 'Missing required fields' })
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;

  @IsNotEmpty({ message: 'Missing required fields' })
  @IsString()
  phone: string;

  @IsNotEmpty({ message: 'Missing required fields' })
  @IsString()
  password: string;
}
