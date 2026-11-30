import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MODELS } from '../../schemas/index.js';
import {
  ProductImagesAdminController,
  ProductImagesController,
} from './product-images.controller.js';
import { ProductImagesService } from './product-images.service.js';

@Module({
  imports: [MongooseModule.forFeature([MODELS.ProductImage, MODELS.Product])],
  controllers: [ProductImagesController, ProductImagesAdminController],
  providers: [ProductImagesService],
})
export class ProductImagesModule {}
