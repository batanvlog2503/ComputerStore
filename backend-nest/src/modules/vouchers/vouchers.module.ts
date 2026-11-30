import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MODELS } from '../../schemas/index.js';
import {
  VouchersAdminController,
  VouchersController,
} from './vouchers.controller.js';
import { VouchersService } from './vouchers.service.js';

@Module({
  imports: [MongooseModule.forFeature([MODELS.Voucher, MODELS.UserVoucher])],
  controllers: [VouchersController, VouchersAdminController],
  providers: [VouchersService],
})
export class VouchersModule {}
