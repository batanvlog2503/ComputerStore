import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiResponse } from '../../common/api-response.js';
import { CurrentUser } from '../../decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../guard/jwt-auth.guard.js';
import type { AuthUser } from './auth.interface.js';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { RegisterDto } from './dto/register.dto.js';

// Express: routes/auth.js (mount tại /auth)
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register') // POST mặc định trả 201
  async register(@Body() dto: RegisterDto) {
    const user = await this.authService.register(dto);
    return ApiResponse.ok({ user }, 'Register Successfully');
  }

  @Post('login')
  async login(@Body() dto: LoginDto) {
    const result = await this.authService.login(dto);
    return ApiResponse.ok(result, 'Login Successfully');
  }

  @Post('refresh-token')
  @HttpCode(HttpStatus.OK) // Express trả 200 cho route này
  async refreshToken(@Body() dto: RefreshTokenDto) {
    const tokens = await this.authService.refresh(dto.refreshToken);
    return ApiResponse.ok(tokens, 'Generate new AccessToken Successfully !!! ');
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async logout(@CurrentUser() user: AuthUser, @Body() dto: RefreshTokenDto) {
    const message = await this.authService.logout(
      String(user._id),
      dto.refreshToken,
    );
    return ApiResponse.message(message);
  }
}
