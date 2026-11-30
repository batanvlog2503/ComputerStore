import { IsNotEmpty, IsString } from 'class-validator';

// POST /auth/login  { email, password }
export class LoginDto {
  @IsNotEmpty({ message: 'Email or password are required !!! ' })
  @IsString()
  email: string;

  @IsNotEmpty({ message: 'Email or password are required !!! ' })
  @IsString()
  password: string;
}
