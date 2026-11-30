import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MODELS } from '../../schemas/index.js';
import { BrandsController } from './brands.controller.js';
import { BrandsService } from './brands.service.js';

@Module({
  imports: [MongooseModule.forFeature([MODELS.Brand])],
  controllers: [BrandsController],
  providers: [BrandsService],
})
export class BrandsModule {}
