import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { PassportModule } from '@nestjs/passport';
import { MODELS } from '../../schemas/index.js';
import { JwtStrategy } from '../../strategy/jwt.strategy.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

@Module({
  imports: [
    UsersModule,
    PassportModule,
    // secret truyền lúc sign/verify (access và refresh dùng 2 secret khác nhau)
    JwtModule.register({}),
    MongooseModule.forFeature([MODELS.RefreshToken, MODELS.Cart, MODELS.User]),
  ],
  controllers: [AuthController],
  // JwtStrategy đăng ký chiến lược 'jwt' cho passport => JwtAuthGuard ở mọi module dùng được
  providers: [AuthService, JwtStrategy],
})
export class AuthModule {}
