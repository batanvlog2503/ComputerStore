import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MODELS } from '../../schemas/index.js';
import {
  ProductVariantsAdminController,
  ProductVariantsController,
} from './product-variants.controller.js';
import { ProductVariantsService } from './product-variants.service.js';

@Module({
  imports: [MongooseModule.forFeature([MODELS.ProductVariant, MODELS.Product])],
  controllers: [ProductVariantsController, ProductVariantsAdminController],
  providers: [ProductVariantsService],
})
export class ProductVariantsModule {}
