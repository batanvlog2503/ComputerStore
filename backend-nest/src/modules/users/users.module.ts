import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MODELS } from '../../schemas/index.js';
import { UsersAdminController } from './users-admin.controller.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

@Module({
  // forFeature: đăng ký Model để @InjectModel(User.name) dùng được trong module này
  imports: [MongooseModule.forFeature([MODELS.User])],
  controllers: [UsersController, UsersAdminController],
  providers: [UsersService],
  exports: [UsersService], // AuthModule + JwtStrategy cần dùng
})
export class UsersModule {}
