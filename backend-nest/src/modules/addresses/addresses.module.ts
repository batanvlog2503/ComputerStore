import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MODELS } from '../../schemas/index.js';
import { AddressesController } from './addresses.controller.js';
import { AddressesService } from './addresses.service.js';

@Module({
  imports: [MongooseModule.forFeature([MODELS.Address])],
  controllers: [AddressesController],
  providers: [AddressesService],
})
export class AddressesModule {}
