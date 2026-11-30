import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MODELS } from '../../schemas/index.js';
import { CartItemsController, CartsController } from './carts.controller.js';
import { CartsService } from './carts.service.js';

// Gộp cart + cart-item vào 1 module vì 2 bảng luôn đi cùng nhau
@Module({
  imports: [
    MongooseModule.forFeature([
      MODELS.Cart,
      MODELS.CartItem,
      MODELS.ProductVariant,
      MODELS.ProductImage,
    ]),
  ],
  controllers: [CartsController, CartItemsController],
  providers: [CartsService],
})
export class CartsModule {}
